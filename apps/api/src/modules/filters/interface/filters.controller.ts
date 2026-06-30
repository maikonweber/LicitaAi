import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, CurrentUser, Roles } from '../../../common/decorators/auth.decorators';
import { FiltersService } from '../application/filters.service';
import { CriarFiltroDto, AtualizarFiltroDto } from './dto/filters.dto';

@ApiTags('Filtros salvos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'filters', version: '1' })
export class FiltersController {
  constructor(private readonly filters: FiltersService) {}

  @Get()
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Listar filtros salvos do usuário' })
  list(@CurrentTenant() tenantId: string, @CurrentUser() user: { sub: string }) {
    return this.filters.list(tenantId, user.sub);
  }

  @Get(':id')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Detalhe do filtro salvo' })
  get(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
  ) {
    return this.filters.getById(tenantId, user.sub, id);
  }

  @Post()
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Salvar filtro de busca' })
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Body() dto: CriarFiltroDto,
  ) {
    return this.filters.create(tenantId, user.sub, dto);
  }

  @Patch(':id')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Atualizar filtro salvo' })
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
    @Body() dto: AtualizarFiltroDto,
  ) {
    return this.filters.update(tenantId, user.sub, id, dto);
  }

  @Delete(':id')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Excluir filtro salvo' })
  remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Param('id') id: string,
  ) {
    return this.filters.remove(tenantId, user.sub, id);
  }
}
