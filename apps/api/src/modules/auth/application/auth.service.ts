import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import { generateSecret, generateURI, verify } from 'otplib';
import {
  ApiKeyOrmEntity,
  MembershipOrmEntity,
  SubscriptionOrmEntity,
  TenantOrmEntity,
  UserOrmEntity,
} from '@licitamais/database';
import { Role } from '@licitamais/shared-kernel';
import { JwtPayload } from '../../../common/decorators/auth.decorators';
import { RefreshTokenStore } from '../infrastructure/refresh-token.store';
import { AuthTokenStore } from '../infrastructure/auth-token.store';
import { MailService } from '../infrastructure/mail.service';

const API_KEY_MAX_ACTIVE = 5;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name?: string; tenantId: string; role: Role };
}

export interface MfaRequiredResponse {
  mfaRequired: true;
  mfaToken: string;
}

export type LoginResult = AuthTokens | MfaRequiredResponse;

export interface ApiKeyCreated {
  id: string;
  name: string;
  keyPrefix: string;
  token: string;
  authorization: string;
  mcpUrl: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface ApiKeyListItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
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
    @InjectRepository(ApiKeyOrmEntity) private readonly apiKeys: Repository<ApiKeyOrmEntity>,
    private readonly jwt: JwtService,
    private readonly refreshStore: RefreshTokenStore,
    private readonly authTokens: AuthTokenStore,
    private readonly mail: MailService,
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

    const verifyToken = await this.authTokens.issue('email_verify', user.id, 24 * 3600);
    await this.mail.sendVerificationEmail(user.email, verifyToken);

    return this.issueTokens(user, tenant.id, Role.ADMIN);
  }

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.users.findOne({
      where: { email: email.toLowerCase() },
      relations: ['memberships'],
    });
    if (!user) throw new Error('Credenciais inválidas');

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new Error('Credenciais inválidas');

    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('E-mail não verificado. Verifique sua caixa de entrada.');
    }

    const membership = user.memberships.find((m) => m.status === 'ACTIVE');
    if (!membership) throw new Error('Usuário sem organização ativa');

    if (user.mfaEnabled && user.mfaSecret) {
      const mfaToken = await this.authTokens.issue('mfa_pending', user.id, 300);
      return { mfaRequired: true, mfaToken };
    }

    return this.issueTokens(user, membership.tenantId, membership.role as Role);
  }

  async verifyMfaLogin(mfaToken: string, code: string): Promise<AuthTokens> {
    const userId = await this.authTokens.consume('mfa_pending', mfaToken);
    if (!userId) throw new UnauthorizedException('Sessão MFA expirada');

    const user = await this.users.findOne({
      where: { id: userId },
      relations: ['memberships'],
    });
    if (!user?.mfaSecret || !(await verify({ token: code, secret: user.mfaSecret })).valid) {
      throw new UnauthorizedException('Código MFA inválido');
    }

    const membership = user.memberships.find((m) => m.status === 'ACTIVE');
    if (!membership) throw new UnauthorizedException('Usuário sem organização ativa');

    return this.issueTokens(user, membership.tenantId, membership.role as Role);
  }

  async verifyEmail(token: string): Promise<{ success: boolean }> {
    const userId = await this.authTokens.consume('email_verify', token);
    if (!userId) throw new BadRequestException('Token inválido ou expirado');

    await this.users.update(userId, { emailVerifiedAt: new Date() });
    return { success: true };
  }

  async resendVerification(email: string): Promise<{ success: boolean }> {
    const user = await this.users.findOne({ where: { email: email.toLowerCase() } });
    if (user && !user.emailVerifiedAt) {
      const token = await this.authTokens.issue('email_verify', user.id, 24 * 3600);
      await this.mail.sendVerificationEmail(user.email, token);
    }
    return { success: true };
  }

  async forgotPassword(email: string): Promise<{ success: boolean }> {
    const user = await this.users.findOne({ where: { email: email.toLowerCase() } });
    if (user) {
      const token = await this.authTokens.issue('password_reset', user.id, 3600);
      await this.mail.sendPasswordResetEmail(user.email, token);
    }
    return { success: true };
  }

  async resetPassword(token: string, password: string): Promise<{ success: boolean }> {
    const userId = await this.authTokens.consume('password_reset', token);
    if (!userId) throw new BadRequestException('Token inválido ou expirado');

    const passwordHash = await argon2.hash(password);
    await this.users.update(userId, { passwordHash });
    return { success: true };
  }

  async enableMfa(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');

    const secret = generateSecret();
    await this.users.update(userId, { mfaSecret: secret, mfaEnabled: false });

    const otpauthUrl = generateURI({
      issuer: 'LicitaMais AI',
      label: user.email,
      secret,
    });
    return { secret, otpauthUrl };
  }

  async confirmMfa(userId: string, code: string): Promise<{ success: boolean }> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user?.mfaSecret) throw new BadRequestException('MFA não iniciado');

    if (!(await verify({ token: code, secret: user.mfaSecret })).valid) {
      throw new BadRequestException('Código inválido');
    }

    await this.users.update(userId, { mfaEnabled: true });
    return { success: true };
  }

  async disableMfa(userId: string, code: string, password: string): Promise<{ success: boolean }> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Senha incorreta');

    if (!user.mfaSecret || !(await verify({ token: code, secret: user.mfaSecret })).valid) {
      throw new BadRequestException('Código MFA inválido');
    }

    await this.users.update(userId, { mfaEnabled: false, mfaSecret: undefined });
    return { success: true };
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

  async createApiKey(
    user: JwtPayload,
    input: { name?: string; expiresInDays?: number },
  ): Promise<ApiKeyCreated> {
    const activeCount = await this.apiKeys.count({
      where: { userId: user.sub, tenantId: user.tenantId, revokedAt: IsNull() },
    });
    if (activeCount >= API_KEY_MAX_ACTIVE) {
      throw new BadRequestException(
        `Limite de ${API_KEY_MAX_ACTIVE} chaves ativas por usuário. Revogue uma antes de criar outra.`,
      );
    }

    const keyPrefix = randomBytes(4).toString('hex');
    const secret = randomBytes(32).toString('base64url');
    const token = `lm_${keyPrefix}_${secret}`;
    const keyHash = createHash('sha256').update(token).digest('hex');

    const expiresInDays = input.expiresInDays ?? 365;
    const expiresAt =
      expiresInDays > 0
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        : null;

    const row = this.apiKeys.create({
      tenantId: user.tenantId,
      userId: user.sub,
      name: (input.name?.trim() || 'MCP Authorization').slice(0, 80),
      keyPrefix,
      keyHash,
      scopes: ['mcp'],
      expiresAt,
    });
    await this.apiKeys.save(row);

    const mcpUrl = this.resolveMcpUrl();
    return {
      id: row.id,
      name: row.name,
      keyPrefix: row.keyPrefix,
      token,
      authorization: `Bearer ${token}`,
      mcpUrl,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listApiKeys(user: JwtPayload): Promise<ApiKeyListItem[]> {
    const rows = await this.apiKeys.find({
      where: { userId: user.sub, tenantId: user.tenantId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      keyPrefix: row.keyPrefix,
      scopes: row.scopes ?? ['mcp'],
      lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async revokeApiKey(user: JwtPayload, id: string): Promise<{ success: boolean }> {
    const row = await this.apiKeys.findOne({
      where: { id, userId: user.sub, tenantId: user.tenantId, revokedAt: IsNull() },
    });
    if (!row) throw new BadRequestException('Chave não encontrada');
    row.revokedAt = new Date();
    await this.apiKeys.save(row);
    return { success: true };
  }

  async validateApiKey(rawToken: string): Promise<JwtPayload | null> {
    if (!rawToken.startsWith('lm_')) return null;
    const parts = rawToken.split('_');
    if (parts.length < 3) return null;
    const keyPrefix = parts[1];
    if (!keyPrefix || keyPrefix.length < 4) return null;

    const row = await this.apiKeys.findOne({
      where: { keyPrefix, revokedAt: IsNull() },
    });
    if (!row) return null;
    if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return null;

    const hash = createHash('sha256').update(rawToken).digest('hex');
    if (hash !== row.keyHash) return null;

    const membership = await this.memberships.findOne({
      where: { userId: row.userId, tenantId: row.tenantId, status: 'ACTIVE' },
    });
    if (!membership) return null;

    const user = await this.users.findOne({ where: { id: row.userId } });
    if (!user) return null;

    // fire-and-forget last used
    void this.apiKeys.update(row.id, { lastUsedAt: new Date() });

    return {
      sub: user.id,
      email: user.email,
      tenantId: row.tenantId,
      role: membership.role as Role,
    };
  }

  private resolveMcpUrl(): string {
    const appUrl = (this.config.get<string>('APP_URL') ?? 'http://localhost:3001').replace(
      /\/$/,
      '',
    );
    return `${appUrl}/api/mcp`;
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
