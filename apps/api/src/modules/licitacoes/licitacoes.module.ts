import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import { LicitacaoOrmEntity, FavoriteOrmEntity } from '@licitamais/database';
import { LicitacoesController } from './interface/licitacoes.controller';
import { LicitacaoRepositoryImpl } from './infrastructure/licitacao.repository.impl';
import { LICITACAO_REPO } from './domain/repositories/licitacao.repository';
import { BuscarLicitacoesHandler } from './application/queries/buscar-licitacoes.handler';
import { ObterLicitacaoHandler } from './application/queries/obter-licitacao.handler';
import { FavoritarLicitacaoHandler } from './application/commands/favoritar-licitacao.handler';

@Module({
  imports: [CqrsModule, TypeOrmModule.forFeature([LicitacaoOrmEntity, FavoriteOrmEntity])],
  controllers: [LicitacoesController],
  providers: [
    { provide: LICITACAO_REPO, useClass: LicitacaoRepositoryImpl },
    BuscarLicitacoesHandler,
    ObterLicitacaoHandler,
    FavoritarLicitacaoHandler,
  ],
})
export class LicitacoesModule {}
