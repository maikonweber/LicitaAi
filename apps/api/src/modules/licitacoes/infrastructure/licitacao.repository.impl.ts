import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FavoriteOrmEntity, LicitacaoOrmEntity } from '@licitamais/database';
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
      meta: {
        limit,
        nextCursor: hasMore ? data[data.length - 1]?.id : undefined,
      },
    };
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
