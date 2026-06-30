import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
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

  @Get('search')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Busca híbrida (denso + BM25 com fusão RRF)' })
  search(@CurrentTenant() tenantId: string, @Query() dto: SearchDto) {
    return this.rag.search({
      tenantId,
      query: dto.q,
      licitacaoId: dto.licitacaoId,
      documentId: dto.documentId,
      topK: dto.topK,
    });
  }

  @Post('upload')
  @Roles(Role.ANALYST)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        nome: { type: 'string' },
        licitacaoId: { type: 'string', format: 'uuid' },
      },
      required: ['file', 'nome'],
    },
  })
  @ApiOperation({ summary: 'Upload PDF → MinIO → fila RAG (extração no worker)' })
  upload(
    @CurrentTenant() tenantId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('nome') nome: string,
    @Body('licitacaoId') licitacaoId?: string,
  ) {
    return this.rag.uploadPdf({
      tenantId,
      licitacaoId,
      nome: nome || file.originalname,
      buffer: file.buffer,
      mimeType: file.mimetype || 'application/pdf',
    });
  }

  @Post('ingest-text')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Ingerir texto diretamente (indexação síncrona + hybrid search)' })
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
  @ApiOperation({ summary: 'Reenfileirar documento para reindexação' })
  reindex(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.rag.reindex(tenantId, id);
  }

  @Get(':id/status')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Status de indexação do documento' })
  status(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.rag.getStatus(tenantId, id);
  }
}
