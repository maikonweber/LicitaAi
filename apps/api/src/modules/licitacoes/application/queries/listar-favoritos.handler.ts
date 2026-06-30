import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { LICITACAO_REPO, LicitacaoRepository } from '../../domain/repositories/licitacao.repository';

export class ListarFavoritosQuery implements IQuery {
  constructor(
    readonly tenantId: string,
    readonly userId: string,
    readonly limit?: number,
    readonly cursor?: string,
  ) {}
}

@QueryHandler(ListarFavoritosQuery)
export class ListarFavoritosHandler implements IQueryHandler<ListarFavoritosQuery> {
  constructor(@Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository) {}

  execute(query: ListarFavoritosQuery) {
    return this.repo.listFavorites(query.tenantId, query.userId, query.limit, query.cursor);
  }
}
