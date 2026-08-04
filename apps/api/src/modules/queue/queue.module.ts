import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Env, parseRedisConnection } from '@licitamais/config';

export const QUEUE_SYNC_LICITACOES = 'lm-sync';
export const QUEUE_SYNC_DOCUMENTOS = 'lm-docs';
export const QUEUE_SYNC_CONTRATOS = 'lm-sync-contratos';
export const QUEUE_SYNC_PCA = 'lm-sync-pca';
export const QUEUE_OUTBOX = 'lm-outbox';
export const QUEUE_IA = 'lm-ia';
export const QUEUE_RAG = 'lm-rag';
export const QUEUE_ALERTS = 'lm-alerts';

const ALL_QUEUES = [
  QUEUE_SYNC_LICITACOES,
  QUEUE_SYNC_DOCUMENTOS,
  QUEUE_SYNC_CONTRATOS,
  QUEUE_SYNC_PCA,
  QUEUE_OUTBOX,
  QUEUE_IA,
  QUEUE_RAG,
  QUEUE_ALERTS,
  // DLQs
  'lm-sync-dlq',
  'lm-docs-dlq',
  'lm-ia-dlq',
  'lm-rag-dlq',
  'lm-alerts-dlq',
  'lm-outbox-dlq',
];

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const redis = parseRedisConnection({
          REDIS_URL: config.get('REDIS_URL'),
          REDIS_HOST: config.get('REDIS_HOST'),
          REDIS_PORT: config.get('REDIS_PORT'),
          REDIS_PASSWORD: config.get('REDIS_PASSWORD'),
        } as Env);
        return {
          prefix: config.get('BULLMQ_PREFIX') || 'licitamais',
          connection: redis.url
            ? { url: redis.url, maxRetriesPerRequest: null }
            : {
                host: redis.host,
                port: redis.port,
                password: redis.password,
                maxRetriesPerRequest: null,
              },
        };
      },
    }),
    BullModule.registerQueue(...ALL_QUEUES.map((name) => ({ name }))),
  ],
  exports: [BullModule],
})
export class QueueModule {}
