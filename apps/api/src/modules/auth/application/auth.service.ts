import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as argon2 from 'argon2';
import {
  MembershipOrmEntity,
  SubscriptionOrmEntity,
  TenantOrmEntity,
  UserOrmEntity,
} from '@licitamais/database';
import { Role } from '@licitamais/shared-kernel';
import { JwtPayload } from '../../../common/decorators/auth.decorators';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name?: string; tenantId: string; role: Role };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserOrmEntity) private readonly users: Repository<UserOrmEntity>,
    @InjectRepository(TenantOrmEntity) private readonly tenants: Repository<TenantOrmEntity>,
    @InjectRepository(MembershipOrmEntity) private readonly memberships: Repository<MembershipOrmEntity>,
    @InjectRepository(SubscriptionOrmEntity) private readonly subscriptions: Repository<SubscriptionOrmEntity>,
    private readonly jwt: JwtService,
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

  async validatePayload(payload: JwtPayload): Promise<JwtPayload> {
    return payload;
  }

  private async issueTokens(
    user: UserOrmEntity,
    tenantId: string,
    role: Role,
  ): Promise<AuthTokens> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      tenantId,
      role,
    };

    const accessToken = await this.jwt.signAsync(payload);
    const refreshToken = await this.jwt.signAsync(
      { ...payload, type: 'refresh' },
      { expiresIn: '7d' },
    );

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
