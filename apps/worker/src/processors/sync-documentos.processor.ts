import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_SYNC_DOCUMENTOS } from '../queues/queue.constants';

@Processor(QUEUE_SYNC_DOCUMENTOS)
export class SyncDocumentosProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncDocumentosProcessor.name);

  async process(job: Job) {
    this.logger.log(`Sync documentos job ${job.id} — placeholder`);
    return { status: 'ok' };
  }
}
