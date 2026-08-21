import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { DocumentoOrmEntity, LicitacaoOrmEntity } from '@licitamais/database';
import { MinioStorageService } from '@licitamais/storage';
import { RagIndexerService } from '@licitamais/rag-core';
import { PaginatedResult } from '@licitamais/shared-kernel';
import { QUEUE_RAG } from '../../queue/queue.module';

export interface RagIndexJobData {
  tenantId: string;
  documentId: string;
}

export interface DocumentListItemDto {
  id: string;
  licitacaoId?: string;
  nome: string;
  mimeType?: string;
  sizeBytes?: number;
  pages?: number;
  status: string;
  pncpDocId?: string;
  fonte: 'pncp' | 'upload';
  hasStoredFile: boolean;
  createdAt: Date;
}

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    @InjectRepository(LicitacaoOrmEntity) private readonly licitacoes: Repository<LicitacaoOrmEntity>,
    private readonly storage: MinioStorageService,
    private readonly ragIndexer: RagIndexerService,
    @InjectQueue(QUEUE_RAG) private readonly ragQueue: Queue<RagIndexJobData>,
  ) {}

  async listDocuments(
    tenantId: string,
    params: { status?: string; cursor?: string; limit?: number },
  ): Promise<PaginatedResult<DocumentListItemDto>> {
    const limit = Math.min(params.limit ?? 20, 100);
    const qb = this.documentos
      .createQueryBuilder('d')
      .where('d.tenant_id = :tenantId', { tenantId })
      .orderBy('d.created_at', 'DESC')
      .take(limit + 1);

    if (params.status) {
      qb.andWhere('d.status = :status', { status: params.status });
    }
    if (params.cursor) {
      qb.andWhere('d.id < :cursor', { cursor: params.cursor });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const data = page.map((d) => this.toDocumentListItem(d));

    return {
      data,
      meta: { limit, nextCursor: hasMore ? page[page.length - 1]?.id : undefined },
    };
  }

  private toDocumentListItem(d: DocumentoOrmEntity): DocumentListItemDto {
    return {
      id: d.id,
      licitacaoId: d.licitacaoId,
      nome: d.nome,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes != null ? Number(d.sizeBytes) : undefined,
      pages: d.pages,
      status: d.status,
      pncpDocId: d.pncpDocId,
      fonte: d.pncpDocId ? 'pncp' : 'upload',
      hasStoredFile: Boolean(d.storageKey && !d.storageKey.startsWith('inline/')),
      createdAt: d.createdAt,
    };
  }

  async uploadPdf(input: {
    tenantId: string;
    licitacaoId?: string;
    nome: string;
    buffer: Buffer;
    mimeType: string;
    pncpDocId?: string;
  }) {
    if (input.pncpDocId) {
      const existing = await this.documentos.findOne({
        where: { tenantId: input.tenantId, pncpDocId: input.pncpDocId },
      });
      if (existing) {
        if (existing.status === 'INDEXED') {
          return { documentId: existing.id, status: existing.status, storageKey: existing.storageKey };
        }
        await this.documentos.update(existing.id, { status: 'PENDING' });
        await this.enqueueIndex(input.tenantId, existing.id);
        return { documentId: existing.id, status: 'PENDING', storageKey: existing.storageKey };
      }
    }

    const filename = `${randomUUID()}.pdf`;
    const storageKey = this.storage.tenantKey(input.tenantId, filename);
    await this.storage.upload(storageKey, input.buffer, input.mimeType);

    const doc = await this.documentos.save(
      this.documentos.create({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: input.nome,
        storageKey,
        mimeType: input.mimeType,
        sizeBytes: String(input.buffer.length),
        pncpDocId: input.pncpDocId,
        status: 'PENDING',
      }),
    );

    await this.enqueueIndex(input.tenantId, doc.id);

    this.logger.log(`PDF ${doc.id} enviado ao storage e enfileirado para RAG`);
    return { documentId: doc.id, status: 'PENDING', storageKey };
  }

  /**
   * Download a remote PDF (PNCP arquivo) and enqueue RAG indexing.
   * If download fails, falls back to text ingest built from licitação metadata
   * so chat still has searchable context.
   */
  async indexFromUrl(input: {
    tenantId: string;
    url: string;
    nome: string;
    licitacaoId?: string;
    pncpDocId?: string;
    tipo?: string;
  }) {
    if (input.pncpDocId) {
      const existing = await this.documentos.findOne({
        where: { tenantId: input.tenantId, pncpDocId: input.pncpDocId },
      });
      if (existing?.status === 'INDEXED') {
        return { documentId: existing.id, status: existing.status, mode: 'cached' as const };
      }
    }

    try {
      const buffer = await this.downloadPdf(input.url);
      const result = await this.uploadPdf({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: input.nome,
        buffer,
        mimeType: 'application/pdf',
        pncpDocId: input.pncpDocId,
      });
      return { ...result, mode: 'pdf' as const };
    } catch (err) {
      this.logger.warn(
        `Download falhou (${input.nome}): ${(err as Error).message} — fallback texto`,
      );
      const text = await this.buildFallbackText(input);
      const result = await this.ingestText({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: input.nome,
        text,
        pncpDocId: input.pncpDocId,
      });
      return {
        documentId: result.documentId,
        status: 'INDEXED',
        mode: 'text-fallback' as const,
        chunks: result.chunks,
      };
    }
  }

  async indexPncpBatch(input: {
    tenantId: string;
    licitacaoId: string;
    documentos: Array<{ nome: string; url: string; pncpDocId?: string; tipo?: string }>;
  }) {
    if (!input.documentos?.length) {
      throw new BadRequestException('Nenhum documento para indexar');
    }

    const results = [];
    for (const doc of input.documentos) {
      const r = await this.indexFromUrl({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: doc.nome,
        url: doc.url,
        pncpDocId: doc.pncpDocId,
        tipo: doc.tipo,
      });
      results.push({ nome: doc.nome, ...r });
    }
    return { indexed: results.length, results };
  }

  async ingestText(input: {
    tenantId: string;
    licitacaoId?: string;
    nome: string;
    text: string;
    pncpDocId?: string;
  }) {
    if (input.pncpDocId) {
      const existing = await this.documentos.findOne({
        where: { tenantId: input.tenantId, pncpDocId: input.pncpDocId },
      });
      if (existing?.status === 'INDEXED') {
        return { documentId: existing.id, chunks: 0 };
      }
      if (existing) {
        await this.documentos.delete(existing.id);
      }
    }

    const doc = await this.documentos.save(
      this.documentos.create({
        tenantId: input.tenantId,
        licitacaoId: input.licitacaoId,
        nome: input.nome,
        storageKey: `inline/${randomUUID()}`,
        mimeType: 'text/plain',
        pncpDocId: input.pncpDocId,
        status: 'PROCESSING',
      }),
    );

    const result = await this.ragIndexer.indexExistingDocument({
      tenantId: input.tenantId,
      documentId: doc.id,
      licitacaoId: input.licitacaoId,
      pages: [{ page: 1, text: input.text }],
    });

    await this.documentos.update(doc.id, { status: 'INDEXED', pages: 1 });

    return { documentId: doc.id, chunks: result.chunks };
  }

  private async enqueueIndex(tenantId: string, documentId: string) {
    await this.ragQueue.add(
      'index',
      { tenantId, documentId },
      { jobId: `rag-${documentId}`, removeOnComplete: true, attempts: 3 },
    );
  }

  private isAllowedRemoteDownloadUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (host !== 'pncp.gov.br' && host !== 'www.pncp.gov.br' && host !== 'treina.pncp.gov.br') {
        return false;
      }
      // Only allow official arquivo endpoints
      return /\/(?:pncp-api|api\/pncp)\/v1\/orgaos\/\d{14}\/compras\/\d{4}\/\d+\/arquivos\/\d+\/?$/.test(
        parsed.pathname,
      );
    } catch {
      return false;
    }
  }

  private async downloadPdf(url: string): Promise<Buffer> {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/pdf,*/*',
        'User-Agent': 'LicitaMais/1.0 (+https://licitacao.muttercorp.com.br)',
      },
      signal: AbortSignal.timeout(60000),
      redirect: 'follow',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) {
      throw new Error('arquivo vazio');
    }
    const head = buf.subarray(0, 5).toString('utf8');
    if (!head.startsWith('%PDF')) {
      throw new Error('conteúdo não é PDF');
    }
    return buf;
  }

  async downloadRemoteFile(url: string, nome?: string) {
    const trimmed = url?.trim();
    if (!trimmed || !this.isAllowedRemoteDownloadUrl(trimmed)) {
      throw new BadRequestException('URL de download inválida ou não permitida');
    }

    try {
      const buffer = await this.downloadPdf(trimmed);
      const fileName = (nome?.trim() || 'documento.pdf').replace(/[^\w.\- ()[\]]+/g, '_');
      return {
        buffer,
        nome: fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`,
        mimeType: 'application/pdf',
      };
    } catch (err) {
      this.logger.warn(`Download remoto falhou (${trimmed}): ${(err as Error).message}`);
      throw new BadRequestException('Não foi possível baixar o arquivo no PNCP');
    }
  }

  private async buildFallbackText(input: {
    nome: string;
    url: string;
    licitacaoId?: string;
    tipo?: string;
  }): Promise<string> {
    let lic: LicitacaoOrmEntity | null = null;
    if (input.licitacaoId) {
      lic = await this.licitacoes.findOne({ where: { id: input.licitacaoId } });
    }
    const raw = (lic?.raw ?? {}) as Record<string, unknown>;
    const orgao = (raw.orgaoEntidade ?? {}) as { razaoSocial?: string; cnpj?: string };
    const lines = [
      `Documento: ${input.nome}`,
      input.tipo ? `Tipo: ${input.tipo}` : '',
      `Fonte: ${input.url}`,
      lic ? `Objeto da licitação: ${lic.objeto}` : '',
      lic?.modalidade ? `Modalidade: ${lic.modalidade}` : '',
      lic?.situacao ? `Situação: ${lic.situacao}` : '',
      lic?.uf ? `UF: ${lic.uf}` : '',
      lic?.municipio ? `Município: ${lic.municipio}` : '',
      lic?.valorEstimado != null ? `Valor estimado: R$ ${lic.valorEstimado}` : '',
      lic?.dataPublicacao ? `Publicação: ${lic.dataPublicacao.toISOString()}` : '',
      lic?.dataAbertura ? `Abertura: ${lic.dataAbertura.toISOString()}` : '',
      orgao.razaoSocial ? `Órgão: ${orgao.razaoSocial}` : '',
      orgao.cnpj ? `CNPJ: ${orgao.cnpj}` : '',
      typeof raw.processo === 'string' ? `Processo: ${raw.processo}` : '',
      typeof raw.numeroCompra === 'string' ? `Nº compra: ${raw.numeroCompra}` : '',
      typeof raw.modoDisputaNome === 'string' ? `Modo de disputa: ${raw.modoDisputaNome}` : '',
      typeof raw.informacaoComplementar === 'string'
        ? `Informações complementares: ${raw.informacaoComplementar}`
        : '',
      raw.amparoLegal && typeof raw.amparoLegal === 'object'
        ? `Amparo legal: ${JSON.stringify(raw.amparoLegal)}`
        : '',
      '',
      'Nota: o PDF oficial não pôde ser baixado neste ambiente; este índice usa os metadados da contratação do PNCP para permitir perguntas básicas no chat.',
    ];
    return lines.filter(Boolean).join('\n');
  }

  async reindex(tenantId: string, documentId: string) {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');

    if (doc.storageKey.startsWith('inline/')) {
      throw new NotFoundException('Reindexação de texto inline não suportada — re-ingira o texto');
    }

    await this.documentos.update(doc.id, { status: 'PENDING' });
    await this.ragQueue.add(
      'index',
      { tenantId, documentId },
      { jobId: `rag-reindex-${doc.id}-${Date.now()}`, removeOnComplete: true, attempts: 3 },
    );
    return { documentId, status: 'PENDING' };
  }

  async getStatus(tenantId: string, documentId: string) {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');
    return { id: doc.id, nome: doc.nome, status: doc.status, pages: doc.pages };
  }

  async getFileForDownload(tenantId: string, documentId: string) {
    const doc = await this.documentos.findOne({ where: { id: documentId, tenantId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');

    if (!doc.storageKey || doc.storageKey.startsWith('inline/')) {
      throw new BadRequestException(
        'Este documento não possui arquivo para download (apenas índice de texto)',
      );
    }

    const buffer = await this.storage.download(doc.storageKey);
    return {
      buffer,
      nome: doc.nome || 'documento.pdf',
      mimeType: doc.mimeType || 'application/pdf',
    };
  }

  search(input: {
    tenantId: string;
    query: string;
    licitacaoId?: string;
    documentId?: string;
    topK?: number;
  }) {
    return this.ragIndexer.hybridSearch(input);
  }
}
