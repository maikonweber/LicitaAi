import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { IaService } from '../application/ia.service';
import { ListResumosDto } from './dto/ia.dto';

@ApiTags('IA')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai/licitacoes')
export class IaController {
  constructor(private readonly ia: IaService) {}

  @Post(':id/resumo')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Gerar resumo executivo, classificação e risco por IA' })
  resumo(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.ia.gerarResumo(tenantId, id);
  }
}

@ApiTags('IA')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiResumosController {
  constructor(private readonly ia: IaService) {}

  @Get('resumos')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Listar resumos gerados por IA do tenant (paginado)' })
  list(@CurrentTenant() tenantId: string, @Query() dto: ListResumosDto) {
    return this.ia.listResumos(tenantId, { cursor: dto.cursor, limit: dto.limit });
  }
}
