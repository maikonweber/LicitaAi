import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LicitacaoOrmEntity, ResumoIaOrmEntity } from '@licitamais/database';
import { LLM_GATEWAY, LlmGateway } from '@licitamais/llm';
import { PaginatedResult } from '@licitamais/shared-kernel';
import { AiUsageService } from '../../llm/application/ai-usage.service';
import { QuotaService } from '../../billing/application/quota.service';
import { RESUMO_JSON_SCHEMA, ResumoIaResult } from '../domain/resumo.schema';

const EXCERPT_MAX_LEN = 240;

export interface ResumoListItemDto {
  id: string;
  licitacaoId: string;
  excerpt?: string;
  risco?: string;
  model?: string;
  createdAt: Date;
}

@Injectable()
export class IaService {
  private readonly logger = new Logger(IaService.name);

  constructor(
    @Inject(LLM_GATEWAY) private readonly llm: LlmGateway,
    @InjectRepository(LicitacaoOrmEntity) private readonly licitacoes: Repository<LicitacaoOrmEntity>,
    @InjectRepository(ResumoIaOrmEntity) private readonly resumos: Repository<ResumoIaOrmEntity>,
    private readonly aiUsage: AiUsageService,
    private readonly quota: QuotaService,
  ) {}

  async listResumos(
    tenantId: string,
    params: { cursor?: string; limit?: number },
  ): Promise<PaginatedResult<ResumoListItemDto>> {
    const limit = Math.min(params.limit ?? 20, 100);
    const qb = this.resumos
      .createQueryBuilder('r')
      .where('r.tenant_id = :tenantId', { tenantId })
      .orderBy('r.created_at', 'DESC')
      .take(limit + 1);

    if (params.cursor) {
      qb.andWhere('r.id < :cursor', { cursor: params.cursor });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const data = page.map((r) => this.toListItem(r));

    return {
      data,
      meta: { limit, nextCursor: hasMore ? page[page.length - 1]?.id : undefined },
    };
  }

  private toListItem(r: ResumoIaOrmEntity): ResumoListItemDto {
    const excerpt = r.objeto
      ? r.objeto.length > EXCERPT_MAX_LEN
        ? `${r.objeto.slice(0, EXCERPT_MAX_LEN)}…`
        : r.objeto
      : undefined;
    return {
      id: r.id,
      licitacaoId: r.licitacaoId,
      excerpt,
      risco: r.risco,
      model: r.model,
      createdAt: r.createdAt,
    };
  }

  async gerarResumo(tenantId: string, licitacaoId: string): Promise<ResumoIaResult> {
    const cached = await this.resumos.findOne({ where: { tenantId, licitacaoId } });
    if (cached) return this.toResult(cached);

    await this.quota.assertAiQuota(tenantId);

    const licitacao = await this.licitacoes.findOne({
      where: { id: licitacaoId },
      relations: ['itens', 'orgao'],
    });
    if (!licitacao) throw new NotFoundException('Licitação não encontrada');

    const contexto = this.buildContext(licitacao);

    const { data, usage } = await this.llm.completeStructured<ResumoIaResult>({
      schemaName: 'resumo_executivo',
      jsonSchema: RESUMO_JSON_SCHEMA,
      messages: [
        {
          role: 'system',
          content:
            'Você é um especialista em licitações públicas brasileiras (Lei 14.133/2021). ' +
            'Analise o edital e gere um resumo executivo estruturado, objetivo e fiel ao texto. ' +
            'Para análise de risco, considere: garantias exigidas, prazos curtos, restrições de marca, ' +
            'complexidade técnica e exigências de habilitação. Responda em português do Brasil.',
        },
        { role: 'user', content: contexto },
      ],
    });

    await this.aiUsage.record({
      tenantId,
      feature: 'resumo',
      model: usage.model,
      tokensIn: usage.tokensIn,
      tokensOut: usage.tokensOut,
      costUsd: usage.costUsd,
    });

    await this.resumos.save(
      this.resumos.create({
        tenantId,
        licitacaoId,
        objeto: data.objeto,
        prazos: data.prazos,
        valor: data.valor,
        exigencias: data.exigencias,
        pontosCriticos: data.pontosCriticos,
        checklist: data.checklist,
        categorias: data.categorias,
        risco: data.risco,
        riscoJustificativa: data.riscoJustificativa,
        model: usage.model,
      }),
    );

    return data;
  }

  private buildContext(licitacao: LicitacaoOrmEntity): string {
    const itens = (licitacao.itens ?? [])
      .slice(0, 30)
      .map((i) => `- ${i.descricao ?? ''} (qtd: ${i.quantidade ?? '-'})`)
      .join('\n');

    return [
      `Objeto: ${licitacao.objeto}`,
      `Modalidade: ${licitacao.modalidade ?? 'N/A'}`,
      `Órgão: ${licitacao.orgao?.razaoSocial ?? 'N/A'}`,
      `UF/Município: ${licitacao.uf ?? '-'} / ${licitacao.municipio ?? '-'}`,
      `Valor estimado: ${licitacao.valorEstimado ?? 'N/A'}`,
      `Data de publicação: ${licitacao.dataPublicacao?.toISOString?.() ?? ''}`,
      `Data de abertura: ${licitacao.dataAbertura?.toISOString?.() ?? 'N/A'}`,
      itens ? `Itens:\n${itens}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  private toResult(entity: ResumoIaOrmEntity): ResumoIaResult {
    return {
      objeto: entity.objeto ?? '',
      prazos: (entity.prazos as ResumoIaResult['prazos']) ?? {},
      valor: (entity.valor as ResumoIaResult['valor']) ?? { moeda: 'BRL' },
      exigencias: (entity.exigencias as string[]) ?? [],
      pontosCriticos: (entity.pontosCriticos as string[]) ?? [],
      checklist: (entity.checklist as ResumoIaResult['checklist']) ?? [],
      categorias: entity.categorias ?? [],
      risco: (entity.risco as ResumoIaResult['risco']) ?? 'MEDIO',
      riscoJustificativa: entity.riscoJustificativa ?? '',
    };
  }
}
