import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiUsageOrmEntity } from '@licitamais/database';
import { PaginatedResult } from '@licitamais/shared-kernel';

export interface AiUsageListItemDto {
  id: string;
  feature: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  createdAt: Date;
}

@Injectable()
export class AiUsageService {
  constructor(
    @InjectRepository(AiUsageOrmEntity) private readonly usage: Repository<AiUsageOrmEntity>,
  ) {}

  async listUsage(
    tenantId: string,
    params: { feature?: string; cursor?: string; limit?: number },
  ): Promise<PaginatedResult<AiUsageListItemDto>> {
    const limit = Math.min(params.limit ?? 20, 100);
    const qb = this.usage
      .createQueryBuilder('u')
      .where('u.tenant_id = :tenantId', { tenantId })
      .orderBy('u.created_at', 'DESC')
      .take(limit + 1);

    if (params.feature) {
      qb.andWhere('u.feature = :feature', { feature: params.feature });
    }
    if (params.cursor) {
      qb.andWhere('u.id < :cursor', { cursor: params.cursor });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const data = page.map((u) => this.toListItem(u));

    return {
      data,
      meta: { limit, nextCursor: hasMore ? page[page.length - 1]?.id : undefined },
    };
  }

  private toListItem(u: AiUsageOrmEntity): AiUsageListItemDto {
    return {
      id: u.id,
      feature: u.feature,
      model: u.model,
      tokensIn: u.tokensIn,
      tokensOut: u.tokensOut,
      costUsd: u.costUsd != null ? Number(u.costUsd) : undefined,
      createdAt: u.createdAt,
    };
  }

  async record(input: {
    tenantId: string;
    feature: string;
    model: string;
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
  }): Promise<void> {
    await this.usage.save(
      this.usage.create({
        tenantId: input.tenantId,
        feature: input.feature,
        model: input.model,
        tokensIn: input.tokensIn,
        tokensOut: input.tokensOut,
        costUsd: String(input.costUsd),
      }),
    );
  }
}
