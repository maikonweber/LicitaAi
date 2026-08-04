import { Module } from '@nestjs/common';
import { AppConfigModule, Env, parseRedisConnection } from '@licitamais/config';
import { DatabaseModule } from '@licitamais/database';
import { StorageModule } from '@licitamais/storage';
import { RagCoreModule } from '@licitamais/rag-core';
import { LlmModule } from '@licitamais/llm';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import {
  QUEUE_SYNC_LICITACOES,
  QUEUE_SYNC_DOCUMENTOS,
  QUEUE_SYNC_CONTRATOS,
  QUEUE_SYNC_PCA,
  QUEUE_OUTBOX,
  QUEUE_IA,
  QUEUE_RAG,
  QUEUE_ALERTS,
  parseWorkerRoles,
  roleEnabled,
} from './queues/queue.constants';
import { SyncLicitacoesProcessor } from './processors/sync-licitacoes.processor';
import { SyncDocumentosProcessor } from './processors/sync-documentos.processor';
import { SyncContratosProcessor } from './processors/sync-contratos.processor';
import { SyncPcaProcessor } from './processors/sync-pca.processor';
import { OutboxProcessor } from './processors/outbox.processor';
import { RagIndexProcessor } from './processors/rag-index.processor';
import { IaProcessProcessor } from './processors/ia-process.processor';
import { AlertsDispatchProcessor } from './processors/alerts-dispatch.processor';
import { DiscordWebhookNotifier } from './notifications/discord-webhook.notifier';
import { PncpModule } from './pncp/pncp.module';
import { PdfExtractorService } from './pdf/pdf-extractor.service';
import { OcrService } from './pdf/ocr.service';

const QUEUE_NAMES = [
  QUEUE_SYNC_LICITACOES,
  QUEUE_SYNC_DOCUMENTOS,
  QUEUE_SYNC_CONTRATOS,
  QUEUE_SYNC_PCA,
  QUEUE_OUTBOX,
  QUEUE_IA,
  QUEUE_RAG,
  QUEUE_ALERTS,
  'lm-sync-dlq',
  'lm-docs-dlq',
  'lm-ia-dlq',
  'lm-rag-dlq',
  'lm-alerts-dlq',
  'lm-outbox-dlq',
];

const roles = parseWorkerRoles(process.env.NEST_WORKER_ROLES);

function providersForRoles(): Array<
  | typeof PdfExtractorService
  | typeof OcrService
  | typeof DiscordWebhookNotifier
  | typeof SyncLicitacoesProcessor
  | typeof SyncContratosProcessor
  | typeof SyncPcaProcessor
  | typeof SyncDocumentosProcessor
  | typeof OutboxProcessor
  | typeof RagIndexProcessor
  | typeof IaProcessProcessor
  | typeof AlertsDispatchProcessor
> {
  const providers: Array<
    | typeof PdfExtractorService
    | typeof OcrService
    | typeof DiscordWebhookNotifier
    | typeof SyncLicitacoesProcessor
    | typeof SyncContratosProcessor
    | typeof SyncPcaProcessor
    | typeof SyncDocumentosProcessor
    | typeof OutboxProcessor
    | typeof RagIndexProcessor
    | typeof IaProcessProcessor
    | typeof AlertsDispatchProcessor
  > = [PdfExtractorService, OcrService, DiscordWebhookNotifier];

  if (roleEnabled(roles, 'sync')) {
    providers.push(SyncLicitacoesProcessor, SyncContratosProcessor, SyncPcaProcessor);
  }
  if (roleEnabled(roles, 'docs')) {
    providers.push(SyncDocumentosProcessor);
  }
  if (roleEnabled(roles, 'outbox')) {
    providers.push(OutboxProcessor);
  }
  if (roleEnabled(roles, 'rag')) {
    providers.push(RagIndexProcessor);
  }
  if (roleEnabled(roles, 'ia')) {
    providers.push(IaProcessProcessor);
  }
  if (roleEnabled(roles, 'alerts')) {
    providers.push(AlertsDispatchProcessor);
  }
  return providers;
}

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    StorageModule,
    RagCoreModule,
    LlmModule,
    PncpModule,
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
    BullModule.registerQueue(...QUEUE_NAMES.map((name) => ({ name }))),
  ],
  providers: providersForRoles(),
})
export class WorkerModule {}
