import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { IaService } from '../application/ia.service';

@ApiTags('IA')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'ai/licitacoes', version: '1' })
export class IaController {
  constructor(private readonly ia: IaService) {}

  @Post(':id/resumo')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Gerar resumo executivo, classificação e risco por IA' })
  resumo(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.ia.gerarResumo(tenantId, id);
  }
}
