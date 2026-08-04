import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { FavoriteOrmEntity, LicitacaoOrmEntity } from '@licitamais/database';
import { LicitacaoIndexerService } from '@licitamais/rag-core';
import { PaginatedResult } from '@licitamais/shared-kernel';
import {
  LicitacaoDto,
  LicitacaoRepository,
  LicitacaoSearchCriteria,
} from '../domain/repositories/licitacao.repository';

@Injectable()
export class LicitacaoRepositoryImpl implements LicitacaoRepository {
  constructor(
    @InjectRepository(LicitacaoOrmEntity) private readonly repo: Repository<LicitacaoOrmEntity>,
    @InjectRepository(FavoriteOrmEntity) private readonly favorites: Repository<FavoriteOrmEntity>,
    private readonly licitacaoIndexer: LicitacaoIndexerService,
  ) {}

  async search(criteria: LicitacaoSearchCriteria): Promise<PaginatedResult<LicitacaoDto>> {
    const limit = Math.min(criteria.limit ?? 20, 100);
    const qb = this.repo.createQueryBuilder('l').orderBy('l.dataPublicacao', 'DESC').take(limit + 1);

    if (criteria.q) {
      qb.andWhere('l.objeto ILIKE :q', { q: `%${criteria.q}%` });
    }
    const ufs = normalizeStringList(criteria.uf);
    if (ufs.length) {
      qb.andWhere('l.uf IN (:...uf)', { uf: ufs.map((u) => u.toUpperCase()) });
    }
    if (criteria.municipio?.trim()) {
      qb.andWhere('l.municipio ILIKE :municipio', {
        municipio: `%${criteria.municipio.trim()}%`,
      });
    }
    if (criteria.modalidade?.trim()) {
      qb.andWhere('l.modalidade ILIKE :modalidade', {
        modalidade: `%${criteria.modalidade.trim()}%`,
      });
    }
    if (criteria.situacao?.trim()) {
      qb.andWhere('l.situacao ILIKE :situacao', {
        situacao: `%${criteria.situacao.trim()}%`,
      });
    }
    if (criteria.valorMin != null) {
      qb.andWhere('l.valorEstimado >= :valorMin', { valorMin: criteria.valorMin });
    }
    if (criteria.valorMax != null) {
      qb.andWhere('l.valorEstimado <= :valorMax', { valorMax: criteria.valorMax });
    }
    if (criteria.publicadaDe) {
      const from = parseDateBound(criteria.publicadaDe, 'start');
      if (from) qb.andWhere('l.dataPublicacao >= :publicadaDe', { publicadaDe: from });
    }
    if (criteria.publicadaAte) {
      const to = parseDateBound(criteria.publicadaAte, 'end');
      if (to) qb.andWhere('l.dataPublicacao <= :publicadaAte', { publicadaAte: to });
    }
    if (criteria.cursor) {
      qb.andWhere('l.id < :cursor', { cursor: criteria.cursor });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const data = (hasMore ? rows.slice(0, limit) : rows).map(this.toDto);

    return {
      data,
      meta: { limit, nextCursor: hasMore ? data[data.length - 1]?.id : undefined },
    };
  }

  async semanticSearch(
    query: string,
    options?: { uf?: string[]; limit?: number },
  ): Promise<LicitacaoDto[]> {
    const limit = Math.min(options?.limit ?? 20, 50);
    const hits = await this.licitacaoIndexer.semanticSearch(query, limit, options?.uf);
    if (!hits.length) {
      const fallback = await this.search({ q: query, uf: options?.uf, limit });
      return fallback.data;
    }

    const ids = hits.map((h) => h.licitacaoId);
    const entities = await this.repo.find({ where: { id: In(ids) } });
    const byId = new Map(entities.map((e) => [e.id, e]));

    const results: LicitacaoDto[] = [];
    for (const h of hits) {
      const entity = byId.get(h.licitacaoId);
      if (entity) {
        results.push({ ...this.toDto(entity), score: h.score });
      }
    }
    return results;
  }

  async findById(id: string): Promise<LicitacaoDto | null> {
    const entity = await this.repo.findOne({
      where: { id },
      relations: ['orgao', 'unidade', 'categoria', 'itens', 'documentos'],
    });
    return entity ? this.toDto(entity) : null;
  }

  async favorite(tenantId: string, userId: string, licitacaoId: string): Promise<void> {
    await this.favorites.upsert({ tenantId, userId, licitacaoId }, ['tenantId', 'userId', 'licitacaoId']);
  }

  async unfavorite(tenantId: string, userId: string, licitacaoId: string): Promise<void> {
    await this.favorites.delete({ tenantId, userId, licitacaoId });
  }

  async listFavorites(
    tenantId: string,
    userId: string,
    limit = 20,
    cursor?: string,
  ): Promise<PaginatedResult<LicitacaoDto>> {
    const take = Math.min(limit, 100);
    const qb = this.favorites
      .createQueryBuilder('f')
      .where('f.tenant_id = :tenantId', { tenantId })
      .andWhere('f.user_id = :userId', { userId })
      .orderBy('f.licitacao_id', 'DESC')
      .take(take + 1);

    if (cursor) {
      qb.andWhere('f.licitacao_id < :cursor', { cursor });
    }

    const favs = await qb.getMany();
    const hasMore = favs.length > take;
    const page = hasMore ? favs.slice(0, take) : favs;
    const ids = page.map((f) => f.licitacaoId);

    if (!ids.length) {
      return { data: [], meta: { limit: take } };
    }

    const licitacoes = await this.repo.find({ where: { id: In(ids) } });
    const byId = new Map(licitacoes.map((l) => [l.id, l]));
    const data = page
      .map((f) => byId.get(f.licitacaoId))
      .filter((l): l is LicitacaoOrmEntity => !!l)
      .map(this.toDto);

    return {
      data,
      meta: {
        limit: take,
        nextCursor: hasMore ? page[page.length - 1]?.licitacaoId : undefined,
      },
    };
  }

  private toDto(entity: LicitacaoOrmEntity): LicitacaoDto {
    const raw = (entity.raw ?? {}) as Record<string, unknown>;
    const orgaoRaw = (raw.orgaoEntidade ?? {}) as Record<string, unknown>;
    const unidadeRaw = (raw.unidadeOrgao ?? {}) as Record<string, unknown>;
    const amparo = raw.amparoLegal as { nome?: string; descricao?: string } | undefined;

    const orgaoNome =
      entity.orgao?.razaoSocial ??
      (typeof orgaoRaw.razaoSocial === 'string' ? orgaoRaw.razaoSocial : undefined);
    const orgaoCnpj = typeof orgaoRaw.cnpj === 'string' ? orgaoRaw.cnpj : undefined;
    const unidadeNome =
      entity.unidade?.nome ??
      (typeof unidadeRaw.nomeUnidade === 'string' ? unidadeRaw.nomeUnidade : undefined);

    const cnpjForLink = orgaoCnpj?.replace(/\D/g, '');
    const sequencial = raw.sequencialCompra != null ? String(raw.sequencialCompra) : undefined;
    const ano = raw.anoCompra != null ? Number(raw.anoCompra) : undefined;
    const linkPncp =
      cnpjForLink && ano && sequencial
        ? `https://pncp.gov.br/app/editais/${cnpjForLink}/${ano}/${sequencial}`
        : undefined;

    return {
      id: entity.id,
      pncpId: entity.pncpId,
      objeto: entity.objeto,
      modalidade: entity.modalidade ?? str(raw.modalidadeNome),
      situacao: entity.situacao ?? str(raw.situacaoCompraNome),
      valorEstimado: entity.valorEstimado ? Number(entity.valorEstimado) : num(raw.valorTotalEstimado),
      uf: entity.uf ?? str(unidadeRaw.ufSigla),
      municipio: entity.municipio ?? str(unidadeRaw.municipioNome),
      dataPublicacao: entity.dataPublicacao,
      dataAbertura: entity.dataAbertura,
      dataEncerramento: str(raw.dataEncerramentoProposta),
      orgao: orgaoNome || orgaoCnpj
        ? {
            nome: orgaoNome,
            cnpj: orgaoCnpj,
            poder: str(orgaoRaw.poderId),
            esfera: str(orgaoRaw.esferaId),
          }
        : undefined,
      unidade: unidadeNome
        ? {
            nome: unidadeNome,
            municipio: entity.municipio ?? str(unidadeRaw.municipioNome),
            uf: entity.uf ?? str(unidadeRaw.ufSigla),
          }
        : undefined,
      processo: str(raw.processo),
      numeroCompra: str(raw.numeroCompra),
      anoCompra: Number.isFinite(ano) ? ano : undefined,
      modoDisputa: str(raw.modoDisputaNome),
      srp: typeof raw.srp === 'boolean' ? raw.srp : undefined,
      amparoLegal: amparo?.nome ?? amparo?.descricao,
      informacaoComplementar: str(raw.informacaoComplementar),
      linkSistemaOrigem: str(raw.linkSistemaOrigem),
      linkProcessoEletronico: str(raw.linkProcessoEletronico),
      linkPncp,
      usuarioNome: str(raw.usuarioNome),
      tipoInstrumento: str(raw.tipoInstrumentoConvocatorioNome),
      itens: entity.itens?.map((i) => ({
        id: i.id,
        descricao: i.descricao,
        quantidade: i.quantidade != null ? Number(i.quantidade) : undefined,
      })),
      documentos: entity.documentos?.map((d) => ({
        id: d.id,
        nome: d.nome,
        status: d.status,
        fonte: d.pncpDocId ? ('pncp' as const) : ('upload' as const),
        pncpDocId: d.pncpDocId,
        url: undefined,
        hasStoredFile: Boolean(d.storageKey && !d.storageKey.startsWith('inline/')),
      })),
      raw: entity.raw,
    };
  }
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function num(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function parseDateBound(value: string, bound: 'start' | 'end'): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  // YYYY-MM-DD → full day bounds in local/UTC-safe way
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T${bound === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`);
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalizeStringList(value?: string[] | string): string[] {
  if (value == null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((v) => String(v).trim()).filter(Boolean);
}
