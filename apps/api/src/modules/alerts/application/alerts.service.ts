import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AlertRuleOrmEntity } from '@licitamais/database';

@Injectable()
export class AlertsService {
  constructor(
    @InjectRepository(AlertRuleOrmEntity) private readonly rules: Repository<AlertRuleOrmEntity>,
  ) {}

  list(tenantId: string) {
    return this.rules.find({ where: { tenantId, active: true } });
  }

  create(tenantId: string, input: { name: string; criteria: Record<string, unknown>; channels: string[] }) {
    const rule = this.rules.create({
      tenantId,
      name: input.name,
      criteria: input.criteria,
      channels: input.channels,
    });
    return this.rules.save(rule);
  }
}
