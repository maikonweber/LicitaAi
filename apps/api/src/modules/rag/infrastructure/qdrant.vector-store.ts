import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QdrantClient } from '@qdrant/js-client-rest';
import {
  QdrantPoint,
  RAG_COLLECTION,
  SearchFilter,
  SearchResultItem,
  VectorStore,
} from '../domain/vector-store';

const VECTOR_SIZE = 1536;

@Injectable()
export class QdrantVectorStore implements VectorStore, OnModuleInit {
  private readonly logger = new Logger(QdrantVectorStore.name);
  private readonly client: QdrantClient;

  constructor(config: ConfigService) {
    this.client = new QdrantClient({ url: config.get<string>('QDRANT_URL') });
  }

  async onModuleInit() {
    try {
      await this.ensureCollection();
    } catch (err) {
      this.logger.warn(`Qdrant indisponível na inicialização: ${(err as Error).message}`);
    }
  }

  async ensureCollection(): Promise<void> {
    const collections = await this.client.getCollections();
    const exists = collections.collections.some((c) => c.name === RAG_COLLECTION);
    if (exists) return;

    await this.client.createCollection(RAG_COLLECTION, {
      vectors: { size: VECTOR_SIZE, distance: 'Cosine' },
    });
    await this.client.createPayloadIndex(RAG_COLLECTION, {
      field_name: 'tenant_id',
      field_schema: 'keyword',
    });
    await this.client.createPayloadIndex(RAG_COLLECTION, {
      field_name: 'licitacao_id',
      field_schema: 'keyword',
    });
    await this.client.createPayloadIndex(RAG_COLLECTION, {
      field_name: 'document_id',
      field_schema: 'keyword',
    });
    this.logger.log(`Collection ${RAG_COLLECTION} criada`);
  }

  async upsert(points: QdrantPoint[]): Promise<void> {
    if (!points.length) return;
    await this.client.upsert(RAG_COLLECTION, {
      wait: true,
      points: points.map((p) => ({ id: p.id, vector: p.vector, payload: p.payload })),
    });
  }

  async search(
    vector: number[],
    filter: SearchFilter,
    topK: number,
  ): Promise<SearchResultItem[]> {
    const must: Record<string, unknown>[] = [
      { key: 'tenant_id', match: { value: filter.tenantId } },
    ];
    if (filter.licitacaoId) must.push({ key: 'licitacao_id', match: { value: filter.licitacaoId } });
    if (filter.documentId) must.push({ key: 'document_id', match: { value: filter.documentId } });

    const result = await this.client.search(RAG_COLLECTION, {
      vector,
      filter: { must },
      limit: topK,
      with_payload: true,
    });

    return result.map((r) => ({
      id: String(r.id),
      score: r.score,
      content: (r.payload?.content as string) ?? '',
      page: r.payload?.page as number | undefined,
      documentId: (r.payload?.document_id as string) ?? '',
    }));
  }

  async deleteByDocument(tenantId: string, documentId: string): Promise<void> {
    await this.client.delete(RAG_COLLECTION, {
      filter: {
        must: [
          { key: 'tenant_id', match: { value: tenantId } },
          { key: 'document_id', match: { value: documentId } },
        ],
      },
    });
  }
}
