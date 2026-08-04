import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_SYNC_PCA } from '../queues/queue.constants';

@Processor(QUEUE_SYNC_PCA)
export class SyncPcaProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncPcaProcessor.name);

  async process(job: Job) {
    this.logger.log(`Sync PCA job ${job.id}`);
    return { ok: true, fetched: 0 };
  }
}
