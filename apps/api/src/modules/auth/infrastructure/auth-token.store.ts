import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import Redis from 'ioredis';

export type AuthTokenPurpose = 'email_verify' | 'password_reset' | 'mfa_pending';

@Injectable()
export class AuthTokenStore implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor(config: ConfigService) {
    this.redis = new Redis({
      host: config.get<string>('REDIS_HOST'),
      port: config.get<number>('REDIS_PORT'),
      password: config.get<string>('REDIS_PASSWORD') || undefined,
    });
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  async issue(purpose: AuthTokenPurpose, userId: string, ttlSeconds: number): Promise<string> {
    const token = randomBytes(32).toString('hex');
    const hash = this.hash(token);
    await this.redis.set(this.key(purpose, hash), userId, 'EX', ttlSeconds);
    return token;
  }

  async consume(purpose: AuthTokenPurpose, token: string): Promise<string | null> {
    const hash = this.hash(token);
    const key = this.key(purpose, hash);
    const userId = await this.redis.get(key);
    if (!userId) return null;
    await this.redis.del(key);
    return userId;
  }

  async peek(purpose: AuthTokenPurpose, token: string): Promise<string | null> {
    return this.redis.get(this.key(purpose, this.hash(token)));
  }

  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private key(purpose: AuthTokenPurpose, hash: string) {
    return `auth:${purpose}:${hash}`;
  }
}
