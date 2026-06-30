import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import {
  LICITACAO_REPO,
  LicitacaoRepository,
  LicitacaoSearchCriteria,
} from '../../domain/repositories/licitacao.repository';

export class BuscarLicitacoesQuery implements IQuery {
  constructor(readonly criteria: LicitacaoSearchCriteria) {}
}

@QueryHandler(BuscarLicitacoesQuery)
export class BuscarLicitacoesHandler implements IQueryHandler<BuscarLicitacoesQuery> {
  constructor(@Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository) {}

  execute(query: BuscarLicitacoesQuery) {
    return this.repo.search(query.criteria);
  }
}
