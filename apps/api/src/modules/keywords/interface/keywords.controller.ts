import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, CurrentUser, Roles } from '../../../common/decorators/auth.decorators';
import { KeywordsService } from '../application/keywords.service';
import { AtualizarKeywordDto, CriarKeywordDto } from './dto/keywords.dto';

@ApiTags('Palavras-chave')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('keywords')
export class KeywordsController {
  constructor(private readonly keywords: KeywordsService) {}

  @Get()
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Listar palavras-chave da organização (alimentam o sync PNCP)' })
  list(@CurrentTenant() tenantId: string) {
    return this.keywords.list(tenantId);
  }

  @Post()
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Cadastrar palavra-chave de monitoramento' })
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Body() dto: CriarKeywordDto,
  ) {
    return this.keywords.create(tenantId, user.sub, dto);
  }

  @Patch(':id')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Atualizar palavra-chave' })
  update(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
    @Body() dto: AtualizarKeywordDto,
  ) {
    return this.keywords.update(tenantId, id, dto);
  }

  @Delete(':id')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Remover palavra-chave' })
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.keywords.remove(tenantId, id);
  }
}
