import { Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, CurrentUser, Roles } from '../../../common/decorators/auth.decorators';
import { BuscarLicitacoesQuery } from '../application/queries/buscar-licitacoes.handler';
import { ObterLicitacaoQuery } from '../application/queries/obter-licitacao.handler';
import { BuscaSemanticaLicitacoesQuery } from '../application/queries/busca-semantica.handler';
import { ListarFavoritosQuery } from '../application/queries/listar-favoritos.handler';
import { FavoritarLicitacaoCommand } from '../application/commands/favoritar-licitacao.handler';
import { DesfavoritarLicitacaoCommand } from '../application/commands/desfavoritar-licitacao.handler';
import { BuscarLicitacoesDto, BuscaSemanticaDto } from './dto/licitacoes.dto';

@ApiTags('Licitações')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('licitacoes')
export class LicitacoesController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Get()
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Buscar licitações (filtro SQL)' })
  buscar(@Query() dto: BuscarLicitacoesDto) {
    return this.queryBus.execute(new BuscarLicitacoesQuery(dto));
  }

  @Get('search')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Busca semântica (embeddings + Qdrant)' })
  buscaSemantica(@Query() dto: BuscaSemanticaDto) {
    return this.queryBus.execute(
      new BuscaSemanticaLicitacoesQuery(dto.q, dto.uf, dto.limit),
    );
  }

  @Get(':id')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Detalhe da licitação' })
  obter(@Param('id') id: string) {
    return this.queryBus.execute(new ObterLicitacaoQuery(id));
  }

  @Post(':id/favorite')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Favoritar licitação' })
  async favoritar(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
  ) {
    await this.commandBus.execute(new FavoritarLicitacaoCommand(tenantId, user.sub, id));
    return { success: true };
  }

  @Delete(':id/favorite')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Desfavoritar licitação' })
  async desfavoritar(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
  ) {
    await this.commandBus.execute(new DesfavoritarLicitacaoCommand(tenantId, user.sub, id));
    return { success: true };
  }
}

@ApiTags('Favoritos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Listar licitações favoritas do usuário' })
  list(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Query('limit') limit?: number,
    @Query('cursor') cursor?: string,
  ) {
    return this.queryBus.execute(new ListarFavoritosQuery(tenantId, user.sub, limit, cursor));
  }
}
