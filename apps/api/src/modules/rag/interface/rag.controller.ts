import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { RagService } from '../application/rag.service';
import { IngestTextDto, SearchDto } from './dto/rag.dto';

@ApiTags('RAG / Documentos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'documents', version: '1' })
export class RagController {
  constructor(private readonly rag: RagService) {}

  @Post('ingest-text')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Ingerir e indexar texto (OCR/extração feita pelo cliente ou worker)' })
  ingest(@CurrentTenant() tenantId: string, @Body() dto: IngestTextDto) {
    return this.rag.ingestText({
      tenantId,
      licitacaoId: dto.licitacaoId,
      nome: dto.nome,
      text: dto.text,
    });
  }

  @Post(':id/reindex')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Reindexar documento' })
  reindex(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.rag.reindex(tenantId, id);
  }

  @Get(':id/status')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Status de indexação do documento' })
  status(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.rag.getStatus(tenantId, id);
  }

  @Get('search')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Busca semântica nos documentos' })
  search(@CurrentTenant() tenantId: string, @Query() dto: SearchDto) {
    return this.rag.search({
      tenantId,
      query: dto.q,
      licitacaoId: dto.licitacaoId,
      documentId: dto.documentId,
      topK: dto.topK,
    });
  }
}
