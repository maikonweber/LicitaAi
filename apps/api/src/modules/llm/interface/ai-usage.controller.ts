import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { AiUsageService } from '../application/ai-usage.service';
import { ListAiUsageDto } from './dto/ai-usage.dto';

@ApiTags('IA')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiUsageController {
  constructor(private readonly aiUsage: AiUsageService) {}

  @Get('usage')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Listar registros de uso de IA do tenant (paginado)' })
  list(@CurrentTenant() tenantId: string, @Query() dto: ListAiUsageDto) {
    return this.aiUsage.listUsage(tenantId, {
      feature: dto.feature,
      cursor: dto.cursor,
      limit: dto.limit,
    });
  }
}
