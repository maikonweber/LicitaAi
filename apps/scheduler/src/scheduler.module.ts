import { Module, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { AppConfigModule } from '@licitamais/config';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Env } from '@licitamais/config';
import {
  QUEUE_SYNC_LICITACOES,
  QUEUE_SYNC_DOCUMENTOS,
  QUEUE_SYNC_CONTRATOS,
  QUEUE_SYNC_PCA,
} from './queues/queue.constants';

@Module({
  imports: [
    AppConfigModule,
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
    ),
  ],
})
export class SchedulerModule implements OnModuleInit {
  constructor(
    @InjectQueue(QUEUE_SYNC_LICITACOES) private readonly licitacoes: Queue,
    @InjectQueue(QUEUE_SYNC_DOCUMENTOS) private readonly documentos: Queue,
    @InjectQueue(QUEUE_SYNC_CONTRATOS) private readonly contratos: Queue,
    @InjectQueue(QUEUE_SYNC_PCA) private readonly pca: Queue,
  ) {}

  async onModuleInit() {
    await this.licitacoes.add(
      'sync',
      {},
      { repeat: { every: 5 * 60 * 1000 }, jobId: 'repeat-sync-licitacoes' },
    );
    await this.documentos.add(
      'sync',
      {},
      { repeat: { every: 30 * 60 * 1000 }, jobId: 'repeat-sync-documentos' },
    );
    await this.contratos.add(
      'sync',
      {},
      { repeat: { every: 60 * 60 * 1000 }, jobId: 'repeat-sync-contratos' },
    );
    await this.pca.add(
      'sync',
      {},
      { repeat: { every: 24 * 60 * 60 * 1000 }, jobId: 'repeat-sync-pca' },
    );
    console.log('Jobs repetíveis registrados');
  }
}
