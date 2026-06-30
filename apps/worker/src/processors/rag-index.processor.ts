import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job } from 'bullmq';
import { DocumentoOrmEntity } from '@licitamais/database';
import { MinioStorageService } from '@licitamais/storage';
import { RagIndexerService } from '@licitamais/rag-core';
import { QUEUE_RAG } from '../queues/queue.constants';
import { PdfExtractorService } from '../pdf/pdf-extractor.service';

export interface RagIndexJobData {
  tenantId: string;
  documentId: string;
}

@Processor(QUEUE_RAG)
export class RagIndexProcessor extends WorkerHost {
  private readonly logger = new Logger(RagIndexProcessor.name);

  constructor(
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    private readonly storage: MinioStorageService,
    private readonly pdfExtractor: PdfExtractorService,
    private readonly ragIndexer: RagIndexerService,
  ) {
    super();
  }

  async process(job: Job<RagIndexJobData>) {
    const { tenantId, documentId } = job.data;
    this.logger.log(`RAG index job ${job.id} doc=${documentId}`);

    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new Error(`Documento ${documentId} não encontrado`);

    let pages: { page: number; text: string }[];

    if (doc.storageKey.startsWith('inline/')) {
      throw new Error('Documento inline deve ser indexado via API ingest-text');
    }

    const buffer = await this.storage.download(doc.storageKey);
    const mime = doc.mimeType ?? 'application/pdf';

    if (mime.includes('pdf')) {
      const extracted = await this.pdfExtractor.extract(buffer);
      pages = extracted.pages;
      if (extracted.usedOcr) {
        this.logger.warn(`Documento ${documentId} pode precisar de OCR dedicado`);
      }
    } else {
      pages = [{ page: 1, text: buffer.toString('utf-8') }];
    }

    const result = await this.ragIndexer.indexExistingDocument({
      tenantId,
      documentId,
      licitacaoId: doc.licitacaoId,
      pages,
    });

    return { documentId, chunks: result.chunks };
  }
}
