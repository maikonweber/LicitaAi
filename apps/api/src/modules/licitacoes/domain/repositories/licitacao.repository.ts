import { PaginatedResult } from '@licitamais/shared-kernel';

export interface LicitacaoSearchCriteria {
  q?: string;
  uf?: string[];
  municipio?: string;
  modalidade?: string;
  situacao?: string;
  valorMin?: number;
  valorMax?: number;
  /** Inclusive lower bound (ISO date or datetime) */
  publicadaDe?: string;
  /** Inclusive upper bound (ISO date or datetime) */
  publicadaAte?: string;
  cursor?: string;
  limit?: number;
}

export interface LicitacaoDto {
  id: string;
  pncpId: string;
  objeto: string;
  modalidade?: string;
  situacao?: string;
  valorEstimado?: number;
  uf?: string;
  municipio?: string;
  dataPublicacao: Date;
  dataAbertura?: Date;
  dataEncerramento?: string;
  score?: number;
  /** Detail fields (from PNCP raw / relations) */
  orgao?: { nome?: string; cnpj?: string; poder?: string; esfera?: string };
  unidade?: { nome?: string; municipio?: string; uf?: string };
  processo?: string;
  numeroCompra?: string;
  anoCompra?: number;
  modoDisputa?: string;
  srp?: boolean;
  amparoLegal?: string;
  informacaoComplementar?: string;
  linkSistemaOrigem?: string;
  linkProcessoEletronico?: string;
  linkPncp?: string;
  usuarioNome?: string;
  tipoInstrumento?: string;
  itens?: Array<{ id: string; descricao?: string; quantidade?: number }>;
  documentos?: Array<{
    id: string;
    nome?: string;
    status?: string;
    tipo?: string;
    url?: string;
    dataPublicacao?: string;
    fonte?: 'pncp' | 'upload';
    pncpDocId?: string;
    /** True when a downloadable binary exists in our object storage */
    hasStoredFile?: boolean;
  }>;
  /** Internal: raw PNCP payload (not always serialized to clients) */
  raw?: Record<string, unknown>;
}

export interface LicitacaoRepository {
  search(criteria: LicitacaoSearchCriteria): Promise<PaginatedResult<LicitacaoDto>>;
  semanticSearch(query: string, options?: { uf?: string[]; limit?: number }): Promise<LicitacaoDto[]>;
  findById(id: string): Promise<LicitacaoDto | null>;
  favorite(tenantId: string, userId: string, licitacaoId: string): Promise<void>;
  unfavorite(tenantId: string, userId: string, licitacaoId: string): Promise<void>;
  listFavorites(tenantId: string, userId: string, limit?: number, cursor?: string): Promise<PaginatedResult<LicitacaoDto>>;
}

export const LICITACAO_REPO = Symbol('LICITACAO_REPO');
