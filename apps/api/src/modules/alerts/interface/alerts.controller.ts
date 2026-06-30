import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { AlertsService } from '../application/alerts.service';
import { AtualizarAlertaDto, CriarAlertaDto } from './dto/alerts.dto';

@ApiTags('Alertas')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'alerts', version: '1' })
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Listar regras de alerta' })
  list(@CurrentTenant() tenantId: string) {
    return this.alerts.list(tenantId);
  }

  @Get(':id')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Detalhe de regra de alerta' })
  get(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.alerts.getById(tenantId, id);
  }

  @Post()
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Criar regra de alerta' })
  create(@CurrentTenant() tenantId: string, @Body() dto: CriarAlertaDto) {
    return this.alerts.create(tenantId, dto);
  }

  @Patch(':id')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Atualizar regra de alerta' })
  update(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
    @Body() dto: AtualizarAlertaDto,
  ) {
    return this.alerts.update(tenantId, id, dto);
  }

  @Delete(':id')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Excluir (desativar) regra de alerta' })
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.alerts.remove(tenantId, id);
  }
}
