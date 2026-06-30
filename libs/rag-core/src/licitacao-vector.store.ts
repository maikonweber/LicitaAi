import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QdrantClient } from '@qdrant/js-client-rest';

export const LICITACOES_COLLECTION = 'licitacoes';
const DENSE_SIZE = 1536;
const DENSE_NAME = 'dense';

export interface LicitacaoVectorPoint {
  id: string;
  dense: number[];
  payload: {
    licitacao_id: string;
    objeto: string;
    uf?: string;
    valor_estimado?: number;
  };
}

export interface LicitacaoSearchHit {
  licitacaoId: string;
  score: number;
  objeto: string;
}

@Injectable()
export class LicitacaoVectorStore {
  private readonly logger = new Logger(LicitacaoVectorStore.name);
  private readonly client: QdrantClient;

  constructor(config: ConfigService) {
    this.client = new QdrantClient({ url: config.get<string>('QDRANT_URL') ?? 'http://localhost:6333' });
  }

  async ensureCollection(): Promise<void> {
    const collections = await this.client.getCollections();
    if (collections.collections.some((c) => c.name === LICITACOES_COLLECTION)) return;

    await this.client.createCollection(LICITACOES_COLLECTION, {
      vectors: { [DENSE_NAME]: { size: DENSE_SIZE, distance: 'Cosine' } },
    });
    await this.client.createPayloadIndex(LICITACOES_COLLECTION, {
      field_name: 'licitacao_id',
      field_schema: 'keyword',
    });
    this.logger.log(`Collection ${LICITACOES_COLLECTION} criada`);
  }

  async upsert(point: LicitacaoVectorPoint): Promise<void> {
    await this.client.upsert(LICITACOES_COLLECTION, {
      wait: true,
      points: [
        {
          id: point.id,
          vector: { [DENSE_NAME]: point.dense },
          payload: point.payload,
        },
      ],
    });
  }

  async search(denseVector: number[], topK: number, uf?: string[]): Promise<LicitacaoSearchHit[]> {
    const filter = uf?.length
      ? { must: [{ key: 'uf', match: { any: uf } }] }
      : undefined;

    const result = await this.client.search(LICITACOES_COLLECTION, {
      vector: { name: DENSE_NAME, vector: denseVector },
      filter,
      limit: topK,
      with_payload: true,
    });

    return result.map((r) => ({
      licitacaoId: (r.payload?.licitacao_id as string) ?? String(r.id),
      score: r.score,
      objeto: (r.payload?.objeto as string) ?? '',
    }));
  }
}
