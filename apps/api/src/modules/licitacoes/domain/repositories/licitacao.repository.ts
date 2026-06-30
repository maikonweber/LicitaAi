import { PaginatedResult } from '@licitamais/shared-kernel';

export interface LicitacaoSearchCriteria {
  q?: string;
  uf?: string[];
  valorMin?: number;
  valorMax?: number;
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
}

export interface LicitacaoRepository {
  search(criteria: LicitacaoSearchCriteria): Promise<PaginatedResult<LicitacaoDto>>;
  findById(id: string): Promise<LicitacaoDto | null>;
  favorite(tenantId: string, userId: string, licitacaoId: string): Promise<void>;
}

export const LICITACAO_REPO = Symbol('LICITACAO_REPO');
