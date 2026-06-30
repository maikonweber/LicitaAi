import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Role } from '@licitamais/shared-kernel';

export interface RefreshTokenRecord {
  familyId: string;
  userId: string;
  tenantId: string;
  role: Role;
  email: string;
}

@Injectable()
export class RefreshTokenStore implements OnModuleDestroy {
  private readonly logger = new Logger(RefreshTokenStore.name);
  private readonly redis: Redis;
  private readonly ttlSeconds: number;

  constructor(config: ConfigService) {
    this.redis = new Redis({
      host: config.get<string>('REDIS_HOST'),
      port: config.get<number>('REDIS_PORT'),
      password: config.get<string>('REDIS_PASSWORD') || undefined,
    });
    this.ttlSeconds = parseTtlSeconds(config.get<string>('JWT_REFRESH_TTL') ?? '7d');
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  async store(jti: string, record: RefreshTokenRecord): Promise<void> {
    const key = this.tokenKey(jti);
    await this.redis.set(key, JSON.stringify(record), 'EX', this.ttlSeconds);
    await this.redis.sadd(this.familyKey(record.familyId), jti);
    await this.redis.expire(this.familyKey(record.familyId), this.ttlSeconds);
  }

  async get(jti: string): Promise<RefreshTokenRecord | null> {
    const raw = await this.redis.get(this.tokenKey(jti));
    return raw ? (JSON.parse(raw) as RefreshTokenRecord) : null;
  }

  async consume(jti: string): Promise<RefreshTokenRecord | null> {
    const record = await this.get(jti);
    if (!record) return null;
    await this.redis.del(this.tokenKey(jti));
    await this.redis.srem(this.familyKey(record.familyId), jti);
    return record;
  }

  async revokeFamily(familyId: string): Promise<void> {
    const jtis = await this.redis.smembers(this.familyKey(familyId));
    if (jtis.length) {
      await this.redis.del(...jtis.map((j) => this.tokenKey(j)), this.familyKey(familyId));
    }
    await this.redis.set(this.revokedFamilyKey(familyId), '1', 'EX', this.ttlSeconds);
    this.logger.warn(`Família de tokens revogada: ${familyId}`);
  }

  async isFamilyRevoked(familyId: string): Promise<boolean> {
    return (await this.redis.exists(this.revokedFamilyKey(familyId))) === 1;
  }

  private tokenKey(jti: string) {
    return `refresh:token:${jti}`;
  }

  private familyKey(familyId: string) {
    return `refresh:family:${familyId}`;
  }

  private revokedFamilyKey(familyId: string) {
    return `refresh:family:revoked:${familyId}`;
  }
}

function parseTtlSeconds(ttl: string): number {
  const match = ttl.match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60;
  const n = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return n * (multipliers[unit] ?? 86400);
}
