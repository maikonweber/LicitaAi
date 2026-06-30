import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job, Queue } from 'bullmq';
import { DocumentoOrmEntity } from '@licitamais/database';
import { QUEUE_RAG, QUEUE_SYNC_DOCUMENTOS } from '../queues/queue.constants';
import { RagIndexJobData } from './rag-index.processor';

@Processor(QUEUE_SYNC_DOCUMENTOS)
export class SyncDocumentosProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncDocumentosProcessor.name);

  constructor(
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    @InjectQueue(QUEUE_RAG) private readonly ragQueue: Queue<RagIndexJobData>,
  ) {
    super();
  }

  async process(job: Job) {
    this.logger.log(`Sync documentos job ${job.id}`);

    const pending = await this.documentos.find({
      where: { status: 'PENDING' },
      take: 50,
      order: { createdAt: 'ASC' },
    });

    let enqueued = 0;
    for (const doc of pending) {
      if (doc.storageKey.startsWith('inline/')) continue;

      await this.documentos.update(doc.id, { status: 'PROCESSING' });
      await this.ragQueue.add(
        'index',
        { tenantId: doc.tenantId, documentId: doc.id },
        { jobId: `rag-${doc.id}`, removeOnComplete: true, attempts: 3 },
      );
      enqueued++;
    }

    this.logger.log(`${enqueued} documentos enfileirados para indexação RAG`);
    return { enqueued, scanned: pending.length };
  }
}
