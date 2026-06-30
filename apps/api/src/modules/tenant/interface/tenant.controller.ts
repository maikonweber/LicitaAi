import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { TenantService } from '../application/tenant.service';
import { InviteUserDto } from './dto/tenant.dto';

@ApiTags('Tenant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'tenants', version: '1' })
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Get('me')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Dados do tenant atual' })
  getMe(@CurrentTenant() tenantId: string) {
    return this.tenantService.getMyTenant(tenantId);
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
