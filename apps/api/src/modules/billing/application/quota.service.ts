import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AiUsageOrmEntity,
  AlertRuleOrmEntity,
  MembershipOrmEntity,
  SubscriptionOrmEntity,
} from '@licitamais/database';
import { parsePlanLimits, isUnlimited } from '../domain/payment-gateway';

@Injectable()
export class QuotaService {
  constructor(
    @InjectRepository(SubscriptionOrmEntity) private readonly subscriptions: Repository<SubscriptionOrmEntity>,
    @InjectRepository(AiUsageOrmEntity) private readonly aiUsage: Repository<AiUsageOrmEntity>,
    @InjectRepository(AlertRuleOrmEntity) private readonly alerts: Repository<AlertRuleOrmEntity>,
    @InjectRepository(MembershipOrmEntity) private readonly memberships: Repository<MembershipOrmEntity>,
  ) {}

  async getLimits(tenantId: string) {
    const sub = await this.subscriptions.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
      relations: ['plan'],
    });
    if (!sub?.plan) {
      return parsePlanLimits({ seats: 1, alerts: 1, aiTokens: 10000, storageMb: 50, channels: ['EMAIL'] });
    }
    return parsePlanLimits(sub.plan.limits as Record<string, unknown>);
  }

  async assertAiQuota(tenantId: string, tokensNeeded = 0): Promise<void> {
    const limits = await this.getLimits(tenantId);
    if (isUnlimited(limits.aiTokens)) return;

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const row = await this.aiUsage
      .createQueryBuilder('u')
      .select('COALESCE(SUM(u.tokens_in + u.tokens_out), 0)', 'total')
      .where('u.tenant_id = :tenantId', { tenantId })
      .andWhere('u.created_at >= :start', { start: startOfMonth })
      .getRawOne<{ total: string }>();

    const used = Number(row?.total ?? 0);
    if (used + tokensNeeded > limits.aiTokens) {
      throw new ForbiddenException(
        `Cota de IA do plano excedida (${used}/${limits.aiTokens} tokens no mês). Faça upgrade.`,
      );
    }
  }

  async assertAlertQuota(tenantId: string): Promise<void> {
    const limits = await this.getLimits(tenantId);
    if (isUnlimited(limits.alerts)) return;

    const count = await this.alerts.count({ where: { tenantId, active: true } });
    if (count >= limits.alerts) {
      throw new ForbiddenException(
        `Limite de alertas do plano atingido (${count}/${limits.alerts}). Faça upgrade.`,
      );
    }
  }

  async assertSeatQuota(tenantId: string): Promise<void> {
    const limits = await this.getLimits(tenantId);
    if (isUnlimited(limits.seats)) return;

    const count = await this.memberships.count({ where: { tenantId, status: 'ACTIVE' } });
    if (count >= limits.seats) {
      throw new ForbiddenException(
        `Limite de assentos do plano atingido (${count}/${limits.seats}). Faça upgrade.`,
      );
    }
  }
}
