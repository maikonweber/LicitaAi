import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QdrantClient } from '@qdrant/js-client-rest';
import { Bm25Encoder, SparseVector } from './bm25.encoder';

export const RAG_COLLECTION = 'documents';
const DENSE_SIZE = 1536;
const DENSE_NAME = 'dense';
const SPARSE_NAME = 'bm25';

export interface QdrantPointInput {
  id: string;
  dense: number[];
  sparse: SparseVector;
  payload: {
    tenant_id: string;
    document_id: string;
    licitacao_id?: string;
    page?: number;
    chunk_index: number;
    content: string;
  };
}

export interface SearchFilter {
  tenantId: string;
  licitacaoId?: string;
  documentId?: string;
}

export interface SearchResultItem {
  id: string;
  score: number;
  content: string;
  page?: number;
  documentId: string;
}

@Injectable()
export class QdrantHybridStore {
  private readonly logger = new Logger(QdrantHybridStore.name);
  private readonly client: QdrantClient;
  readonly bm25 = new Bm25Encoder();

  constructor(config: ConfigService) {
    this.client = new QdrantClient({ url: config.get<string>('QDRANT_URL') ?? 'http://localhost:6333' });
  }

  async ensureCollection(): Promise<void> {
    const collections = await this.client.getCollections();
    const exists = collections.collections.some((c) => c.name === RAG_COLLECTION);

    if (!exists) {
      await this.client.createCollection(RAG_COLLECTION, {
        vectors: { [DENSE_NAME]: { size: DENSE_SIZE, distance: 'Cosine' } },
        sparse_vectors: { [SPARSE_NAME]: {} },
      });
      await this.createPayloadIndexes();
      this.logger.log(`Collection ${RAG_COLLECTION} criada (dense + sparse)`);
      return;
    }

    const info = await this.client.getCollection(RAG_COLLECTION);
    const hasSparse = info.config?.params?.sparse_vectors?.[SPARSE_NAME];
    if (!hasSparse) {
      this.logger.warn(`Collection ${RAG_COLLECTION} sem sparse vectors — recriando`);
      await this.client.deleteCollection(RAG_COLLECTION);
      await this.ensureCollection();
    }
  }

  async upsert(points: QdrantPointInput[]): Promise<void> {
    if (!points.length) return;
    await this.client.upsert(RAG_COLLECTION, {
      wait: true,
      points: points.map((p) => ({
        id: p.id,
        vector: { [DENSE_NAME]: p.dense },
        sparse_vectors: { [SPARSE_NAME]: { indices: p.sparse.indices, values: p.sparse.values } },
        payload: p.payload,
      })),
    });
  }

  async hybridSearch(
    denseVector: number[],
    queryText: string,
    filter: SearchFilter,
    topK: number,
  ): Promise<SearchResultItem[]> {
    const sparse = this.bm25.encodeQuery(queryText);
    const must = this.buildFilter(filter);

    const result = await this.client.query(RAG_COLLECTION, {
      prefetch: [
        { query: denseVector, using: DENSE_NAME, filter: { must }, limit: Math.max(topK * 3, 20) },
        {
          query: { indices: sparse.indices, values: sparse.values },
          using: SPARSE_NAME,
          filter: { must },
          limit: Math.max(topK * 3, 20),
        },
      ],
      query: { fusion: 'rrf' },
      filter: { must },
      limit: topK,
      with_payload: true,
    });

    return result.points.map((r) => ({
      id: String(r.id),
      score: r.score ?? 0,
      content: (r.payload?.content as string) ?? '',
      page: r.payload?.page as number | undefined,
      documentId: (r.payload?.document_id as string) ?? '',
    }));
  }

  async denseSearch(
    denseVector: number[],
    filter: SearchFilter,
    topK: number,
  ): Promise<SearchResultItem[]> {
    const must = this.buildFilter(filter);
    const result = await this.client.search(RAG_COLLECTION, {
      vector: { name: DENSE_NAME, vector: denseVector },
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
    try {
      await this.client.delete(RAG_COLLECTION, {
        filter: {
          must: [
            { key: 'tenant_id', match: { value: tenantId } },
            { key: 'document_id', match: { value: documentId } },
          ],
        },
      });
    } catch (err) {
      const msg = (err as Error).message ?? '';
      if (/404|Not Found|doesn't exist|not found/i.test(msg)) return;
      throw err;
    }
  }

  private buildFilter(filter: SearchFilter): Record<string, unknown>[] {
    const must: Record<string, unknown>[] = [
      { key: 'tenant_id', match: { value: filter.tenantId } },
    ];
    if (filter.licitacaoId) must.push({ key: 'licitacao_id', match: { value: filter.licitacaoId } });
    if (filter.documentId) must.push({ key: 'document_id', match: { value: filter.documentId } });
    return must;
  }

  private async createPayloadIndexes(): Promise<void> {
    for (const field of ['tenant_id', 'licitacao_id', 'document_id'] as const) {
      await this.client.createPayloadIndex(RAG_COLLECTION, {
        field_name: field,
        field_schema: 'keyword',
      });
    }
  }
}
