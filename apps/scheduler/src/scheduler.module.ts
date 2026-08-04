import { Module, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { AppConfigModule, Env, parseRedisConnection } from '@licitamais/config';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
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
