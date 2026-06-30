import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AlertRuleOrmEntity,
  AiUsageOrmEntity,
  DocumentoOrmEntity,
  LicitacaoOrmEntity,
  ResumoIaOrmEntity,
} from '@licitamais/database';

export interface DashboardKpis {
  licitacoesMonitoradas: number;
  valorTotalEstimado: number;
  alertasAtivos: number;
  novosEditais30d: number;
  pdfsIndexados: number;
  consultasIa: number;
  custoIaUsd: number;
  resumosGerados: number;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(LicitacaoOrmEntity) private readonly licitacoes: Repository<LicitacaoOrmEntity>,
    @InjectRepository(DocumentoOrmEntity) private readonly documentos: Repository<DocumentoOrmEntity>,
    @InjectRepository(AlertRuleOrmEntity) private readonly alerts: Repository<AlertRuleOrmEntity>,
    @InjectRepository(AiUsageOrmEntity) private readonly aiUsage: Repository<AiUsageOrmEntity>,
    @InjectRepository(ResumoIaOrmEntity) private readonly resumos: Repository<ResumoIaOrmEntity>,
  ) {}

  async getKpis(tenantId: string): Promise<DashboardKpis> {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      licitacoesMonitoradas,
      valorRow,
      alertasAtivos,
      novosEditais30d,
      pdfsIndexados,
      consultasIa,
      custoRow,
      resumosGerados,
    ] = await Promise.all([
      this.licitacoes.count(),
      this.licitacoes
        .createQueryBuilder('l')
        .select('COALESCE(SUM(l.valor_estimado), 0)', 'total')
        .getRawOne<{ total: string }>(),
      this.alerts.count({ where: { tenantId, active: true } }),
      this.licitacoes
        .createQueryBuilder('l')
        .where('l.data_publicacao >= :since', { since })
        .getCount(),
      this.documentos.count({ where: { tenantId, status: 'INDEXED' } }),
      this.aiUsage.count({ where: { tenantId } }),
      this.aiUsage
        .createQueryBuilder('u')
        .select('COALESCE(SUM(u.cost_usd), 0)', 'total')
        .where('u.tenant_id = :tenantId', { tenantId })
        .getRawOne<{ total: string }>(),
      this.resumos.count({ where: { tenantId } }),
    ]);

    return {
      licitacoesMonitoradas,
      valorTotalEstimado: Number(valorRow?.total ?? 0),
      alertasAtivos,
      novosEditais30d,
      pdfsIndexados,
      consultasIa,
      custoIaUsd: Number(custoRow?.total ?? 0),
      resumosGerados,
    };
  }
}
