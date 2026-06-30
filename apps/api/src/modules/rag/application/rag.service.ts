import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { DocumentoOrmEntity } from '@licitamais/database';
import { MinioStorageService } from '@licitamais/storage';
import { RagIndexerService } from '@licitamais/rag-core';
import { QUEUE_RAG } from '../../queue/queue.module';

export interface RagIndexJobData {
  tenantId: string;
  documentId: string;
}

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    private readonly storage: MinioStorageService,
    private readonly ragIndexer: RagIndexerService,
    @InjectQueue(QUEUE_RAG) private readonly ragQueue: Queue<RagIndexJobData>,
  ) {}

  async uploadPdf(input: {
    tenantId: string;
    licitacaoId?: string;
    nome: string;
    buffer: Buffer;
    mimeType: string;
  }) {
    const filename = `${randomUUID()}.pdf`;
    const storageKey = this.storage.tenantKey(input.tenantId, filename);
    await this.storage.upload(storageKey, input.buffer, input.mimeType);

    const doc = await this.documentos.save(
      this.documentos.create({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: input.nome,
        storageKey,
        mimeType: input.mimeType,
        sizeBytes: String(input.buffer.length),
        status: 'PENDING',
      }),
    );

    await this.ragQueue.add(
      'index',
      { tenantId: input.tenantId, documentId: doc.id },
      { jobId: `rag-${doc.id}`, removeOnComplete: true, attempts: 3 },
    );

    this.logger.log(`PDF ${doc.id} enviado ao MinIO e enfileirado para RAG`);
    return { documentId: doc.id, status: 'PENDING', storageKey };
  }

  async ingestText(input: {
    tenantId: string;
    licitacaoId?: string;
    nome: string;
    text: string;
  }) {
    const doc = await this.documentos.save(
      this.documentos.create({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: input.nome,
        storageKey: `inline/${randomUUID()}`,
        mimeType: 'text/plain',
        status: 'PROCESSING',
      }),
    );

    const result = await this.ragIndexer.indexExistingDocument({
      tenantId: input.tenantId,
      documentId: doc.id,
      licitacaoId: input.licitacaoId,
      pages: [{ page: 1, text: input.text }],
    });

    return { documentId: doc.id, chunks: result.chunks };
  }

  async reindex(tenantId: string, documentId: string) {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');

    if (doc.storageKey.startsWith('inline/')) {
      throw new NotFoundException('Reindexação de texto inline não suportada — re-ingira o texto');
    }

    await this.documentos.update(doc.id, { status: 'PENDING' });
    await this.ragQueue.add(
      'index',
      { tenantId, documentId },
      { jobId: `rag-reindex-${doc.id}-${Date.now()}`, removeOnComplete: true, attempts: 3 },
    );
    return { documentId, status: 'PENDING' };
  }

  async getStatus(tenantId: string, documentId: string) {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');
    return { id: doc.id, nome: doc.nome, status: doc.status, pages: doc.pages };
  }

  search(input: {
    tenantId: string;
    query: string;
    licitacaoId?: string;
    documentId?: string;
    topK?: number;
  }) {
    return this.ragIndexer.hybridSearch(input);
  }
}
