import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AlertRuleOrmEntity } from '@licitamais/database';
import { QuotaService } from '../../billing/application/quota.service';

@Injectable()
export class AlertsService {
  constructor(
    @InjectRepository(AlertRuleOrmEntity) private readonly rules: Repository<AlertRuleOrmEntity>,
    private readonly quota: QuotaService,
  ) {}

  list(tenantId: string) {
    return this.rules.find({ where: { tenantId, active: true } });
  }

  async create(tenantId: string, input: { name: string; criteria: Record<string, unknown>; channels: string[] }) {
    await this.quota.assertAlertQuota(tenantId);
    const rule = this.rules.create({
      tenantId,
      name: input.name,
      criteria: input.criteria,
      channels: input.channels,
    });
    return this.rules.save(rule);
  }
}
