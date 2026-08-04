import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import { LicitacaoOrmEntity, FavoriteOrmEntity } from '@licitamais/database';
import { RagCoreModule } from '@licitamais/rag-core';
import { LicitacoesController, FavoritesController } from './interface/licitacoes.controller';
import { LicitacaoRepositoryImpl } from './infrastructure/licitacao.repository.impl';
import { LICITACAO_REPO } from './domain/repositories/licitacao.repository';
import { BuscarLicitacoesHandler } from './application/queries/buscar-licitacoes.handler';
import { ObterLicitacaoHandler } from './application/queries/obter-licitacao.handler';
import { BuscaSemanticaLicitacoesHandler } from './application/queries/busca-semantica.handler';
import { ListarFavoritosHandler } from './application/queries/listar-favoritos.handler';
import { FavoritarLicitacaoHandler } from './application/commands/favoritar-licitacao.handler';
import { DesfavoritarLicitacaoHandler } from './application/commands/desfavoritar-licitacao.handler';
import { PncpArquivosService } from './infrastructure/pncp-arquivos.service';

@Module({
  imports: [CqrsModule, RagCoreModule, TypeOrmModule.forFeature([LicitacaoOrmEntity, FavoriteOrmEntity])],
  controllers: [LicitacoesController, FavoritesController],
  providers: [
    { provide: LICITACAO_REPO, useClass: LicitacaoRepositoryImpl },
    PncpArquivosService,
    BuscarLicitacoesHandler,
    ObterLicitacaoHandler,
    BuscaSemanticaLicitacoesHandler,
    ListarFavoritosHandler,
    FavoritarLicitacaoHandler,
    DesfavoritarLicitacaoHandler,
  ],
})
export class LicitacoesModule {}
