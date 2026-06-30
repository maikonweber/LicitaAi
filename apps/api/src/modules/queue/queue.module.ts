import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Env } from '@licitamais/config';

export const QUEUE_SYNC_LICITACOES = 'sync-licitacoes';
export const QUEUE_SYNC_DOCUMENTOS = 'sync-documentos';
export const QUEUE_SYNC_CONTRATOS = 'sync-contratos';
export const QUEUE_SYNC_PCA = 'sync-pca';
export const QUEUE_OUTBOX = 'events-outbox';
export const QUEUE_IA = 'ia-process';
export const QUEUE_RAG = 'rag-index';
export const QUEUE_ALERTS = 'alerts-dispatch';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        connection: {
          host: config.get('REDIS_HOST'),
          port: config.get('REDIS_PORT'),
          password: config.get('REDIS_PASSWORD') || undefined,
        },
      }),
    }),
    BullModule.registerQueue(
      { name: QUEUE_SYNC_LICITACOES },
      { name: QUEUE_SYNC_DOCUMENTOS },
      { name: QUEUE_SYNC_CONTRATOS },
      { name: QUEUE_SYNC_PCA },
      { name: QUEUE_OUTBOX },
      { name: QUEUE_IA },
      { name: QUEUE_RAG },
      { name: QUEUE_ALERTS },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
