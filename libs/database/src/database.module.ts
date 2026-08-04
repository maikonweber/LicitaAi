import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Env, getDatabaseUrl, resolveSynchronize } from '@licitamais/config';
import { entities } from './entities';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const env = {
          NODE_ENV: config.get('NODE_ENV'),
          TYPEORM_SYNC: config.get('TYPEORM_SYNC'),
          DATABASE_URL: config.get('DATABASE_URL'),
          DATABASE_HOST: config.get('DATABASE_HOST'),
          DATABASE_PORT: config.get('DATABASE_PORT'),
          DATABASE_USER: config.get('DATABASE_USER'),
          DATABASE_PASSWORD: config.get('DATABASE_PASSWORD'),
          DATABASE_NAME: config.get('DATABASE_NAME'),
          DATABASE_SCHEMA: config.get('DATABASE_SCHEMA') ?? 'public',
          DATABASE_SSL: config.get('DATABASE_SSL'),
        } as Env;

        const url = getDatabaseUrl(env);
        const useSsl = env.DATABASE_SSL === true || /[?&]sslmode=require/.test(url);
        const schema = env.DATABASE_SCHEMA || 'public';

        return {
          type: 'postgres' as const,
          url,
          schema,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          entities,
          synchronize: resolveSynchronize(env),
          logging: config.get('NODE_ENV') === 'development',
          autoLoadEntities: false,
        };
      },
    }),
    TypeOrmModule.forFeature(entities),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
