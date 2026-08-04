import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { TenantService } from '../application/tenant.service';
import { InviteUserDto, UpdateNotificationSettingsDto } from './dto/tenant.dto';

@ApiTags('Tenant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Get('me')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Dados do tenant atual' })
  getMe(@CurrentTenant() tenantId: string) {
    return this.tenantService.getMyTenant(tenantId);
  }

  @Patch('me/notification-channels')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Atualizar canais de notificação (ex.: Discord webhook)' })
  updateNotificationChannels(
    @CurrentTenant() tenantId: string,
    @Body() dto: UpdateNotificationSettingsDto,
  ) {
    return this.tenantService.updateNotificationSettings(tenantId, dto);
  }

  @Get('me/members')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Listar membros' })
  listMembers(@CurrentTenant() tenantId: string) {
    return this.tenantService.listMembers(tenantId);
  }

  @Post('me/invites')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Convidar usuário' })
  invite(
    @CurrentTenant() tenantId: string,
    @Body() dto: InviteUserDto,
  ) {
    return this.tenantService.inviteUser(tenantId, dto.email, dto.role);
  }
}
