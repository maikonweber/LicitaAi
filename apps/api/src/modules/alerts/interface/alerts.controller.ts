import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { AlertsService } from '../application/alerts.service';
import { CriarAlertaDto } from './dto/alerts.dto';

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

  @Post()
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Criar regra de alerta' })
  create(@CurrentTenant() tenantId: string, @Body() dto: CriarAlertaDto) {
    return this.alerts.create(tenantId, dto);
  }
}
