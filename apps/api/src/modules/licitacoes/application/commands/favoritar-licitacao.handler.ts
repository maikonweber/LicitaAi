import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { LICITACAO_REPO, LicitacaoRepository } from '../../domain/repositories/licitacao.repository';

export class FavoritarLicitacaoCommand implements ICommand {
  constructor(
    readonly tenantId: string,
    readonly userId: string,
    readonly licitacaoId: string,
  ) {}
}

@CommandHandler(FavoritarLicitacaoCommand)
export class FavoritarLicitacaoHandler implements ICommandHandler<FavoritarLicitacaoCommand> {
  constructor(@Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository) {}

  execute(command: FavoritarLicitacaoCommand) {
    return this.repo.favorite(command.tenantId, command.userId, command.licitacaoId);
  }
}
