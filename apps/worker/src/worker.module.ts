import { Module } from '@nestjs/common';
import { AppConfigModule } from '@licitamais/config';
import { DatabaseModule } from '@licitamais/database';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Env } from '@licitamais/config';
import {
  QUEUE_SYNC_LICITACOES,
  QUEUE_SYNC_DOCUMENTOS,
  QUEUE_OUTBOX,
  QUEUE_IA,
  QUEUE_RAG,
} from './queues/queue.constants';
import { SyncLicitacoesProcessor } from './processors/sync-licitacoes.processor';
import { SyncDocumentosProcessor } from './processors/sync-documentos.processor';
import { OutboxProcessor } from './processors/outbox.processor';
import { PncpModule } from './pncp/pncp.module';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    PncpModule,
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
      { name: QUEUE_OUTBOX },
      { name: QUEUE_IA },
      { name: QUEUE_RAG },
    ),
  ],
  providers: [SyncLicitacoesProcessor, SyncDocumentosProcessor, OutboxProcessor],
})
export class WorkerModule {}
