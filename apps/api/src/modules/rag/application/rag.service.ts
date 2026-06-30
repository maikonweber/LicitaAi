import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { DocChunkOrmEntity, DocumentoOrmEntity } from '@licitamais/database';
import { LLM_GATEWAY, LlmGateway } from '../../llm/domain/llm-gateway';
import { ChunkingService } from './chunking.service';
import { QdrantPoint, VECTOR_STORE, VectorStore } from '../domain/vector-store';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    @InjectRepository(DocChunkOrmEntity) private readonly chunks: Repository<DocChunkOrmEntity>,
    @Inject(VECTOR_STORE) private readonly vectorStore: VectorStore,
    @Inject(LLM_GATEWAY) private readonly llm: LlmGateway,
    private readonly chunking: ChunkingService,
  ) {}

  async ingestText(input: {
    tenantId: string;
    licitacaoId?: string;
    nome: string;
    text: string;
  }): Promise<{ documentId: string; chunks: number }> {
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

    try {
      const textChunks = this.chunking.chunk(input.text);
      if (!textChunks.length) {
        await this.documentos.update(doc.id, { status: 'FAILED' });
        return { documentId: doc.id, chunks: 0 };
      }

      const embeddings = await this.llm.embed({ input: textChunks.map((c) => c.content) });

      const points: QdrantPoint[] = [];
      const chunkEntities: DocChunkOrmEntity[] = [];

      textChunks.forEach((chunk, i) => {
        const pointId = randomUUID();
        points.push({
          id: pointId,
          vector: embeddings[i],
          payload: {
            tenant_id: input.tenantId,
            document_id: doc.id,
            licitacao_id: input.licitacaoId,
            page: chunk.page,
            chunk_index: chunk.index,
            content: chunk.content,
          },
        });
        chunkEntities.push(
          this.chunks.create({
            tenantId: input.tenantId,
            documentoId: doc.id,
            licitacaoId: input.licitacaoId,
            chunkIndex: chunk.index,
            page: chunk.page,
            content: chunk.content,
            qdrantPointId: pointId,
            tokenCount: Math.round(chunk.content.length / 4),
          }),
        );
      });

      await this.vectorStore.ensureCollection();
      await this.vectorStore.upsert(points);
      await this.chunks.save(chunkEntities);
      await this.documentos.update(doc.id, { status: 'INDEXED' });

      return { documentId: doc.id, chunks: points.length };
    } catch (err) {
      this.logger.error(`Falha ao indexar documento ${doc.id}: ${(err as Error).message}`);
      await this.documentos.update(doc.id, { status: 'FAILED' });
      throw err;
    }
  }

  async reindex(tenantId: string, documentId: string): Promise<{ chunks: number }> {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');

    const existing = await this.chunks.find({
      where: { documentoId: documentId, tenantId },
      order: { chunkIndex: 'ASC' },
    });
    if (!existing.length) return { chunks: 0 };

    await this.vectorStore.deleteByDocument(tenantId, documentId);
    const embeddings = await this.llm.embed({ input: existing.map((c) => c.content) });

    const points: QdrantPoint[] = existing.map((chunk, i) => {
      const pointId = randomUUID();
      chunk.qdrantPointId = pointId;
      return {
        id: pointId,
        vector: embeddings[i],
        payload: {
          tenant_id: tenantId,
          document_id: documentId,
          licitacao_id: chunk.licitacaoId,
          page: chunk.page,
          chunk_index: chunk.chunkIndex,
          content: chunk.content,
        },
      };
    });

    await this.vectorStore.upsert(points);
    await this.chunks.save(existing);
    await this.documentos.update(documentId, { status: 'INDEXED' });

    return { chunks: points.length };
  }

  async getStatus(tenantId: string, documentId: string) {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');
    return { id: doc.id, nome: doc.nome, status: doc.status };
  }

  async search(input: {
    tenantId: string;
    query: string;
    licitacaoId?: string;
    documentId?: string;
    topK?: number;
  }) {
    const [embedding] = await this.llm.embed({ input: [input.query] });
    return this.vectorStore.search(
      embedding,
      { tenantId: input.tenantId, licitacaoId: input.licitacaoId, documentId: input.documentId },
      input.topK ?? 8,
    );
  }
}
