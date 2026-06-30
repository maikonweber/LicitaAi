import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import {
  MembershipOrmEntity,
  SubscriptionOrmEntity,
  TenantOrmEntity,
  UserOrmEntity,
} from '@licitamais/database';
import { Role } from '@licitamais/shared-kernel';
import { JwtPayload } from '../../../common/decorators/auth.decorators';
import { RefreshTokenStore } from '../infrastructure/refresh-token.store';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name?: string; tenantId: string; role: Role };
}

interface RefreshJwtPayload extends JwtPayload {
  type: 'refresh';
  jti: string;
  familyId: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserOrmEntity) private readonly users: Repository<UserOrmEntity>,
    @InjectRepository(TenantOrmEntity) private readonly tenants: Repository<TenantOrmEntity>,
    @InjectRepository(MembershipOrmEntity) private readonly memberships: Repository<MembershipOrmEntity>,
    @InjectRepository(SubscriptionOrmEntity) private readonly subscriptions: Repository<SubscriptionOrmEntity>,
    private readonly jwt: JwtService,
    private readonly refreshStore: RefreshTokenStore,
    private readonly config: ConfigService,
  ) {}

  async register(input: {
    email: string;
    password: string;
    name: string;
    orgName: string;
  }): Promise<AuthTokens> {
    const existing = await this.users.findOne({ where: { email: input.email.toLowerCase() } });
    if (existing) throw new Error('E-mail já cadastrado');

    const passwordHash = await argon2.hash(input.password);
    const slug = input.orgName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);

    const user = this.users.create({
      email: input.email.toLowerCase(),
      passwordHash,
      name: input.name,
    });
    await this.users.save(user);

    const tenant = this.tenants.create({
      name: input.orgName,
      slug: `${slug}-${Date.now().toString(36)}`,
      status: 'TRIAL',
    });
    await this.tenants.save(tenant);

    const membership = this.memberships.create({
      tenantId: tenant.id,
      userId: user.id,
      role: Role.ADMIN,
    });
    await this.memberships.save(membership);

    const subscription = this.subscriptions.create({
      tenantId: tenant.id,
      planId: 'FREE',
      provider: 'INTERNAL',
      status: 'TRIALING',
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });
    await this.subscriptions.save(subscription);

    return this.issueTokens(user, tenant.id, Role.ADMIN);
  }

  async login(email: string, password: string): Promise<AuthTokens> {
    const user = await this.users.findOne({
      where: { email: email.toLowerCase() },
      relations: ['memberships'],
    });
    if (!user) throw new Error('Credenciais inválidas');

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new Error('Credenciais inválidas');

    const membership = user.memberships.find((m) => m.status === 'ACTIVE');
    if (!membership) throw new Error('Usuário sem organização ativa');

    return this.issueTokens(user, membership.tenantId, membership.role as Role);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: RefreshJwtPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshJwtPayload>(refreshToken);
    } catch {
      throw new UnauthorizedException('Refresh token inválido ou expirado');
    }

    if (payload.type !== 'refresh' || !payload.jti || !payload.familyId) {
      throw new UnauthorizedException('Token inválido');
    }

    if (await this.refreshStore.isFamilyRevoked(payload.familyId)) {
      throw new UnauthorizedException('Sessão comprometida — faça login novamente');
    }

    const existing = await this.refreshStore.get(payload.jti);
    if (!existing) {
      await this.refreshStore.revokeFamily(payload.familyId);
      throw new UnauthorizedException('Sessão comprometida — faça login novamente');
    }

    await this.refreshStore.consume(payload.jti);

    const user = await this.users.findOne({ where: { id: existing.userId } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');

    return this.issueTokens(
      user,
      existing.tenantId,
      existing.role,
      payload.familyId,
    );
  }

  async logout(refreshToken: string): Promise<{ success: boolean }> {
    try {
      const payload = await this.jwt.verifyAsync<RefreshJwtPayload>(refreshToken);
      if (payload.familyId) {
        await this.refreshStore.revokeFamily(payload.familyId);
      } else if (payload.jti) {
        await this.refreshStore.consume(payload.jti);
      }
    } catch {
      // token já inválido — logout idempotente
    }
    return { success: true };
  }

  async validatePayload(payload: JwtPayload): Promise<JwtPayload> {
    return payload;
  }

  private async issueTokens(
    user: UserOrmEntity,
    tenantId: string,
    role: Role,
    existingFamilyId?: string,
  ): Promise<AuthTokens> {
    const familyId = existingFamilyId ?? randomUUID();
    const jti = randomUUID();

    const base: JwtPayload = {
      sub: user.id,
      email: user.email,
      tenantId,
      role,
    };

    const accessTtl = (this.config.get<string>('JWT_ACCESS_TTL') ?? '15m') as JwtSignOptions['expiresIn'];
    const refreshTtl = (this.config.get<string>('JWT_REFRESH_TTL') ?? '7d') as JwtSignOptions['expiresIn'];

    const accessToken = await this.jwt.signAsync(base, { expiresIn: accessTtl });
    const refreshToken = await this.jwt.signAsync(
      { ...base, type: 'refresh', jti, familyId } satisfies RefreshJwtPayload,
      { expiresIn: refreshTtl },
    );

    await this.refreshStore.store(jti, {
      familyId,
      userId: user.id,
      tenantId,
      role,
      email: user.email,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenantId,
        role,
      },
    };
  }
}
