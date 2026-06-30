import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, CurrentUser, Roles } from '../../../common/decorators/auth.decorators';
import { BuscarLicitacoesQuery } from '../application/queries/buscar-licitacoes.handler';
import { ObterLicitacaoQuery } from '../application/queries/obter-licitacao.handler';
import { FavoritarLicitacaoCommand } from '../application/commands/favoritar-licitacao.handler';
import { BuscarLicitacoesDto } from './dto/licitacoes.dto';

@ApiTags('Licitações')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'licitacoes', version: '1' })
export class LicitacoesController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Get()
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Buscar licitações' })
  buscar(@Query() dto: BuscarLicitacoesDto) {
    return this.queryBus.execute(new BuscarLicitacoesQuery(dto));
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
  favoritar(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
  ) {
    return this.commandBus.execute(new FavoritarLicitacaoCommand(tenantId, user.sub, id));
  }
}
