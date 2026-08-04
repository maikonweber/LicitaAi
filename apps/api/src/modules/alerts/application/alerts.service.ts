import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AlertRuleOrmEntity, TenantOrmEntity } from '@licitamais/database';
import { QuotaService } from '../../billing/application/quota.service';

@Injectable()
export class AlertsService {
  constructor(
    @InjectRepository(AlertRuleOrmEntity) private readonly rules: Repository<AlertRuleOrmEntity>,
    @InjectRepository(TenantOrmEntity) private readonly tenants: Repository<TenantOrmEntity>,
    private readonly quota: QuotaService,
  ) {}

  list(tenantId: string) {
    return this.rules.find({ where: { tenantId, active: true }, order: { createdAt: 'DESC' } });
  }

  async getById(tenantId: string, id: string) {
    const rule = await this.rules.findOne({ where: { id, tenantId } });
    if (!rule) throw new NotFoundException('Alerta não encontrado');
    return rule;
  }

  async create(
    tenantId: string,
    input: { name: string; criteria: Record<string, unknown>; channels: string[]; mode?: string },
  ) {
    await this.quota.assertAlertQuota(tenantId);
    if (!input.channels.length) {
      throw new BadRequestException('Selecione ao menos um canal de notificação');
    }
    await this.assertDiscordReady(tenantId, input.channels);
    const rule = this.rules.create({
      tenantId,
      name: input.name,
      criteria: input.criteria,
      channels: input.channels,
      mode: input.mode ?? 'REALTIME',
    });
    return this.rules.save(rule);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<{ name: string; criteria: Record<string, unknown>; channels: string[]; mode: string; active: boolean }>,
  ) {
    const rule = await this.getById(tenantId, id);
    if (input.channels) {
      if (!input.channels.length) {
        throw new BadRequestException('Selecione ao menos um canal de notificação');
      }
      await this.assertDiscordReady(tenantId, input.channels);
    }
    Object.assign(rule, input);
    return this.rules.save(rule);
  }

  async remove(tenantId: string, id: string) {
    const rule = await this.getById(tenantId, id);
    rule.active = false;
    await this.rules.save(rule);
    return { success: true };
  }

  private async assertDiscordReady(tenantId: string, channels: string[]) {
    if (!channels.includes('DISCORD')) return;

    const tenant = await this.tenants.findOne({ where: { id: tenantId } });
    const settings = (tenant?.settings ?? {}) as Record<string, unknown>;
    const webhook =
      typeof settings.discordWebhookUrl === 'string' ? settings.discordWebhookUrl.trim() : '';

    if (!webhook) {
      throw new BadRequestException(
        'Cadastre o webhook Discord em Alertas antes de usar o canal DISCORD',
      );
    }
  }
}
