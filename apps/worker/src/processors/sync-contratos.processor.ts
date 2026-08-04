import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_SYNC_CONTRATOS } from '../queues/queue.constants';

@Processor(QUEUE_SYNC_CONTRATOS)
export class SyncContratosProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncContratosProcessor.name);

  async process(job: Job) {
    this.logger.log(`Sync contratos job ${job.id}`);
    // PNCP contratos sync — stub until dedicated client methods land
    return { ok: true, fetched: 0 };
  }
}
