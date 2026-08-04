import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { Repository } from 'typeorm';
import {
  AlertRuleOrmEntity,
  LicitacaoOrmEntity,
  TenantOrmEntity,
} from '@licitamais/database';
import { QUEUE_ALERTS } from '../queues/queue.constants';
import { DiscordWebhookNotifier } from '../notifications/discord-webhook.notifier';

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function matchesRule(
  licitacao: LicitacaoOrmEntity,
  criteria: Record<string, unknown>,
): boolean {
  const keywords = Array.isArray(criteria.keywords)
    ? criteria.keywords.map((k) => normalizeText(String(k))).filter(Boolean)
    : [];
  const ufs = Array.isArray(criteria.uf)
    ? criteria.uf.map((u) => String(u).toUpperCase()).filter(Boolean)
    : [];

  if (ufs.length && (!licitacao.uf || !ufs.includes(licitacao.uf.toUpperCase()))) {
    return false;
  }

  if (keywords.length) {
    const objeto = normalizeText(licitacao.objeto ?? '');
    if (!keywords.some((kw) => objeto.includes(kw))) {
      return false;
    }
  }

  // Sem critérios concretos: não dispara para todos os editais
  if (!keywords.length && !ufs.length) {
    return false;
  }

  return true;
}

@Processor(QUEUE_ALERTS)
export class AlertsDispatchProcessor extends WorkerHost {
  private readonly logger = new Logger(AlertsDispatchProcessor.name);

  constructor(
    @InjectRepository(AlertRuleOrmEntity) private readonly rules: Repository<AlertRuleOrmEntity>,
    @InjectRepository(LicitacaoOrmEntity) private readonly licitacoes: Repository<LicitacaoOrmEntity>,
    @InjectRepository(TenantOrmEntity) private readonly tenants: Repository<TenantOrmEntity>,
    private readonly discord: DiscordWebhookNotifier,
  ) {
    super();
  }

  async process(job: Job) {
    const eventType = String(job.data?.eventType ?? job.name);
    const licitacaoId = job.data?.licitacaoId as string | undefined;
    this.logger.log(`Alerts dispatch job=${job.id} event=${eventType}`);

    if (!licitacaoId) {
      return { ok: true, skipped: true, reason: 'missing_licitacaoId', eventType };
    }

    const licitacao = await this.licitacoes.findOne({ where: { id: licitacaoId } });
    if (!licitacao) {
      return { ok: true, skipped: true, reason: 'licitacao_not_found', eventType };
    }

    const activeRules = await this.rules.find({ where: { active: true } });
    const matched = activeRules.filter((rule) => matchesRule(licitacao, rule.criteria ?? {}));

    let discordSent = 0;
    const tenantCache = new Map<string, TenantOrmEntity | null>();

    for (const rule of matched) {
      if (!rule.channels.includes('DISCORD')) continue;

      let tenant = tenantCache.get(rule.tenantId);
      if (tenant === undefined) {
        tenant = await this.tenants.findOne({ where: { id: rule.tenantId } });
        tenantCache.set(rule.tenantId, tenant);
      }

      const webhook = (tenant?.settings as Record<string, unknown> | undefined)?.discordWebhookUrl;
      if (typeof webhook !== 'string' || !webhook.trim()) {
        this.logger.warn(`Alerta ${rule.id} usa DISCORD sem webhook no tenant ${rule.tenantId}`);
        continue;
      }

      const sent = await this.discord.sendAlert(webhook.trim(), {
        alertName: rule.name,
        objeto: licitacao.objeto,
        uf: licitacao.uf,
        municipio: licitacao.municipio,
        valorEstimado: licitacao.valorEstimado != null ? Number(licitacao.valorEstimado) : undefined,
        pncpId: licitacao.pncpId,
        licitacaoId: licitacao.id,
      });
      if (sent) discordSent += 1;
    }

    return {
      ok: true,
      eventType,
      licitacaoId,
      matched: matched.length,
      discordSent,
    };
  }
}
