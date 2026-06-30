import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { DocChunkOrmEntity, DocumentoOrmEntity } from '@licitamais/database';
import { LLM_GATEWAY, LlmGateway } from '@licitamais/llm';
import { ChunkingService } from './chunking.service';
import { QdrantHybridStore } from './qdrant.store';

export interface IndexPageInput {
  page: number;
  text: string;
}

@Injectable()
export class RagIndexerService {
  private readonly logger = new Logger(RagIndexerService.name);
  private readonly chunking = new ChunkingService();

  constructor(
    private readonly qdrant: QdrantHybridStore,
    @Inject(LLM_GATEWAY) private readonly llm: LlmGateway,
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    @InjectRepository(DocChunkOrmEntity) private readonly chunks: Repository<DocChunkOrmEntity>,
  ) {}

  async indexExistingDocument(input: {
    tenantId: string;
    documentId: string;
    licitacaoId?: string;
    pages: IndexPageInput[];
  }): Promise<{ chunks: number }> {
    const doc = await this.documentos.findOne({
      where: { id: input.documentId, tenantId: input.tenantId },
    });
    if (!doc) throw new Error(`Documento ${input.documentId} não encontrado`);

    await this.documentos.update(doc.id, { status: 'PROCESSING' });

    try {
      await this.chunks.delete({ documentoId: doc.id, tenantId: input.tenantId });
      await this.qdrant.deleteByDocument(input.tenantId, doc.id);

      const textChunks = this.chunking.chunkPages(input.pages);
      if (!textChunks.length) {
        await this.documentos.update(doc.id, { status: 'FAILED' });
        return { chunks: 0 };
      }

      const embeddings = await this.llm.embed({ input: textChunks.map((c) => c.content) });
      await this.qdrant.ensureCollection();

      const chunkEntities: DocChunkOrmEntity[] = [];
      const points = textChunks.map((chunk, i) => {
        const pointId = randomUUID();
        chunkEntities.push(
          this.chunks.create({
            tenantId: input.tenantId,
            documentoId: doc.id,
            licitacaoId: input.licitacaoId ?? doc.licitacaoId,
            chunkIndex: chunk.index,
            page: chunk.page,
            content: chunk.content,
            qdrantPointId: pointId,
            tokenCount: Math.round(chunk.content.length / 4),
          }),
        );
        return {
          id: pointId,
          dense: embeddings[i],
          sparse: this.qdrant.bm25.encode(chunk.content),
          payload: {
            tenant_id: input.tenantId,
            document_id: doc.id,
            licitacao_id: input.licitacaoId ?? doc.licitacaoId,
            page: chunk.page,
            chunk_index: chunk.index,
            content: chunk.content,
          },
        };
      });

      await this.qdrant.upsert(points);
      await this.chunks.save(chunkEntities);
      await this.documentos.update(doc.id, {
        status: 'INDEXED',
        pages: input.pages.length,
      });

      this.logger.log(`Documento ${doc.id} indexado: ${points.length} chunks`);
      return { chunks: points.length };
    } catch (err) {
      this.logger.error(`Falha indexação ${doc.id}: ${(err as Error).message}`);
      await this.documentos.update(doc.id, { status: 'FAILED' });
      throw err;
    }
  }

  async hybridSearch(input: {
    tenantId: string;
    query: string;
    licitacaoId?: string;
    documentId?: string;
    topK?: number;
  }) {
    const [embedding] = await this.llm.embed({ input: [input.query] });
    return this.qdrant.hybridSearch(
      embedding,
      input.query,
      {
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        documentId: input.documentId,
      },
      input.topK ?? 8,
    );
  }
}
