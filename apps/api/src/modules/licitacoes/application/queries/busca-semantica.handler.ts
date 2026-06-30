import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import {
  LICITACAO_REPO,
  LicitacaoRepository,
} from '../../domain/repositories/licitacao.repository';

export class BuscaSemanticaLicitacoesQuery implements IQuery {
  constructor(
    readonly q: string,
    readonly uf?: string[],
    readonly limit?: number,
  ) {}
}

@QueryHandler(BuscaSemanticaLicitacoesQuery)
export class BuscaSemanticaLicitacoesHandler implements IQueryHandler<BuscaSemanticaLicitacoesQuery> {
  constructor(@Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository) {}

  execute(query: BuscaSemanticaLicitacoesQuery) {
    return this.repo.semanticSearch(query.q, { uf: query.uf, limit: query.limit });
  }
}
