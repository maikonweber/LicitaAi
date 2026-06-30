import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { LICITACAO_REPO, LicitacaoRepository } from '../../domain/repositories/licitacao.repository';

export class ObterLicitacaoQuery implements IQuery {
  constructor(readonly id: string) {}
}

@QueryHandler(ObterLicitacaoQuery)
export class ObterLicitacaoHandler implements IQueryHandler<ObterLicitacaoQuery> {
  constructor(@Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository) {}

  async execute(query: ObterLicitacaoQuery) {
    const licitacao = await this.repo.findById(query.id);
    if (!licitacao) throw new NotFoundException('Licitação não encontrada');
    return licitacao;
  }
}
