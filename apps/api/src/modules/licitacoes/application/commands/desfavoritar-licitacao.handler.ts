import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { LICITACAO_REPO, LicitacaoRepository } from '../../domain/repositories/licitacao.repository';

export class DesfavoritarLicitacaoCommand {
  constructor(
    readonly tenantId: string,
    readonly userId: string,
    readonly licitacaoId: string,
  ) {}
}

@CommandHandler(DesfavoritarLicitacaoCommand)
export class DesfavoritarLicitacaoHandler implements ICommandHandler<DesfavoritarLicitacaoCommand> {
  constructor(@Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository) {}

  execute(command: DesfavoritarLicitacaoCommand) {
    return this.repo.unfavorite(command.tenantId, command.userId, command.licitacaoId);
  }
}
