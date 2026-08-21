import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, Roles } from '../../../common/decorators/auth.decorators';
import { RagService } from '../application/rag.service';
import { IndexPncpBatchDto, IndexUrlDto, IngestTextDto, ListDocumentsDto, SearchDto } from './dto/rag.dto';

@ApiTags('RAG / Documentos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('documents')
export class RagController {
  constructor(private readonly rag: RagService) {}

  @Get()
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Listar documentos indexados do tenant (paginado)' })
  list(@CurrentTenant() tenantId: string, @Query() dto: ListDocumentsDto) {
    return this.rag.listDocuments(tenantId, {
      status: dto.status,
      cursor: dto.cursor,
      limit: dto.limit,
    });
  }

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

  @Post('index-url')
  @Roles(Role.ANALYST)
  @ApiOperation({
    summary: 'Baixar PDF de URL (PNCP) → storage → fila RAG (fallback texto se download falhar)',
  })
  indexUrl(@CurrentTenant() tenantId: string, @Body() dto: IndexUrlDto) {
    return this.rag.indexFromUrl({
      tenantId,
      url: dto.url,
      nome: dto.nome,
      licitacaoId: dto.licitacaoId,
      pncpDocId: dto.pncpDocId,
    });
  }

  @Post('index-pncp')
  @Roles(Role.ANALYST)
  @ApiOperation({ summary: 'Indexar em lote documentos oficiais do PNCP para uma licitação' })
  indexPncp(@CurrentTenant() tenantId: string, @Body() dto: IndexPncpBatchDto) {
    return this.rag.indexPncpBatch({
      tenantId,
      licitacaoId: dto.licitacaoId,
      documentos: dto.documentos,
    });
  }

  @Get('remote-download')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Proxy de download de arquivo oficial do PNCP' })
  async remoteDownload(
    @Query('url') url: string,
    @Query('nome') nome: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.rag.downloadRemoteFile(url, nome);
    const safeName = file.nome.replace(/[^\w.\- ()[\]]+/g, '_');
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(file.nome)}`,
      'Content-Length': String(file.buffer.length),
    });
    return new StreamableFile(file.buffer);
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

  @Get(':id/download')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Download do arquivo do documento (PDF armazenado)' })
  async download(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.rag.getFileForDownload(tenantId, id);
    const safeName = file.nome.replace(/[^\w.\- ()[\]]+/g, '_');
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(file.nome)}`,
      'Content-Length': String(file.buffer.length),
    });
    return new StreamableFile(file.buffer);
  }
}
