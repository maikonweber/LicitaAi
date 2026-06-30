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
    if (criteria.uf?.length) {
      qb.andWhere('l.uf IN (:...uf)', { uf: criteria.uf });
    }
    if (criteria.valorMin != null) {
      qb.andWhere('l.valorEstimado >= :valorMin', { valorMin: criteria.valorMin });
    }
    if (criteria.valorMax != null) {
      qb.andWhere('l.valorEstimado <= :valorMax', { valorMax: criteria.valorMax });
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
    return {
      id: entity.id,
      pncpId: entity.pncpId,
      objeto: entity.objeto,
      modalidade: entity.modalidade,
      situacao: entity.situacao,
      valorEstimado: entity.valorEstimado ? Number(entity.valorEstimado) : undefined,
      uf: entity.uf,
      municipio: entity.municipio,
      dataPublicacao: entity.dataPublicacao,
      dataAbertura: entity.dataAbertura,
    };
  }
}
