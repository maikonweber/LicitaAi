import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiUsageOrmEntity } from '@licitamais/database';

@Injectable()
export class AiUsageService {
  constructor(
    @InjectRepository(AiUsageOrmEntity) private readonly usage: Repository<AiUsageOrmEntity>,
  ) {}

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
