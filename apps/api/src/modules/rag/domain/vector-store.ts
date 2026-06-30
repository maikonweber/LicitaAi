export interface QdrantPoint {
  id: string;
  vector: number[];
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

export interface VectorStore {
  ensureCollection(): Promise<void>;
  upsert(points: QdrantPoint[]): Promise<void>;
  search(vector: number[], filter: SearchFilter, topK: number): Promise<SearchResultItem[]>;
  deleteByDocument(tenantId: string, documentId: string): Promise<void>;
}

export const VECTOR_STORE = Symbol('VECTOR_STORE');
export const RAG_COLLECTION = 'documents';
