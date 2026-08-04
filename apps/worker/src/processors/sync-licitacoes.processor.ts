import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job } from 'bullmq';
import { createHash } from 'crypto';
import {
  LicitacaoOrmEntity,
  OutboxEventOrmEntity,
  TenantKeywordOrmEntity,
} from '@licitamais/database';
import { Env } from '@licitamais/config';
import { LicitacaoIndexerService } from '@licitamais/rag-core';
import { QUEUE_SYNC_LICITACOES } from '../queues/queue.constants';
import { formatPncpDate, PncpClient, PncpLicitacaoRaw } from '../pncp/pncp.client';

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function matchesKeyword(objeto: string, keywordNormalized: string): boolean {
  return normalizeText(objeto).includes(keywordNormalized);
}

@Processor(QUEUE_SYNC_LICITACOES)
export class SyncLicitacoesProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncLicitacoesProcessor.name);

  constructor(
    private readonly pncp: PncpClient,
    private readonly licitacaoIndexer: LicitacaoIndexerService,
    private readonly config: ConfigService<Env, true>,
    @InjectRepository(LicitacaoOrmEntity) private readonly licitacoes: Repository<LicitacaoOrmEntity>,
    @InjectRepository(OutboxEventOrmEntity) private readonly outbox: Repository<OutboxEventOrmEntity>,
    @InjectRepository(TenantKeywordOrmEntity)
    private readonly keywords: Repository<TenantKeywordOrmEntity>,
  ) {
    super();
  }

  async process(job: Job) {
    this.logger.log(`Sync licitações job ${job.id}`);

    const activeKeywords = await this.keywords.find({ where: { active: true } });
    if (!activeKeywords.length) {
      this.logger.log('Nenhuma keyword ativa — sync PNCP ignorado (banco não cresce sem demanda)');
      return { synced: 0, matched: 0, skipped: true };
    }

    const syncDays = this.config.get('PNCP_SYNC_DAYS') ?? 3;
    const pageSize = this.config.get('PNCP_PAGE_SIZE') ?? 50;
    const modalidades = String(this.config.get('PNCP_MODALIDADES') ?? '6,8,5')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    const end = new Date();
    const start = new Date(end.getTime() - syncDays * 24 * 60 * 60 * 1000);
    const dataFinal = formatPncpDate(end);
    const dataInicial = formatPncpDate(start);

    // Fetch nationally per modalidade; UF filter from keywords is applied locally
    // (avoids modalidade×UF explosion that triggers PNCP 429).
    let fetched = 0;
    let matched = 0;
    let upserted = 0;
    const seenPncpIds = new Set<string>();

    for (const modalidade of modalidades) {
      try {
        const items = await this.pncp.fetchAllLicitacoes({
          dataInicial,
          dataFinal,
          codigoModalidadeContratacao: modalidade,
          tamanhoPagina: pageSize,
        });
        fetched += items.length;

        for (const raw of items) {
          const pncpId = String(raw.numeroControlePNCP ?? '');
          if (!pncpId || seenPncpIds.has(pncpId)) continue;
          seenPncpIds.add(pncpId);

          const objeto = String(raw.objetoCompra ?? raw.objeto ?? '');
          if (!objeto) continue;

          const itemUf = String(raw.unidadeOrgao?.ufSigla ?? '').toUpperCase() || undefined;

          const hit = activeKeywords.some((kw) => {
            if (!matchesKeyword(objeto, kw.keywordNormalized)) return false;
            if (kw.uf && itemUf && kw.uf.toUpperCase() !== itemUf) return false;
            return true;
          });
          if (!hit) continue;
          matched += 1;

          const saved = await this.upsertLicitacao(raw, pncpId, objeto, itemUf);
          if (saved) upserted += 1;
        }

        // Pause between modalidades to respect PNCP rate limits
        await new Promise((r) => setTimeout(r, 1500));
      } catch (err) {
        this.logger.warn(`Falha PNCP modalidade=${modalidade}: ${(err as Error).message}`);
      }
    }

    this.logger.log(
      `Sync concluído: fetched=${fetched} matched=${matched} upserted=${upserted} keywords=${activeKeywords.length}`,
    );
    return { fetched, matched, upserted, keywords: activeKeywords.length };
  }

  private async upsertLicitacao(
    raw: PncpLicitacaoRaw,
    pncpId: string,
    objeto: string,
    uf?: string,
  ): Promise<boolean> {
    const contentHash = createHash('sha256').update(JSON.stringify(raw)).digest('hex');
    const existing = await this.licitacoes.findOne({ where: { pncpId } });

    if (existing && existing.contentHash === contentHash) {
      return false;
    }

    const entity = existing ?? this.licitacoes.create({ pncpId });
    entity.contentHash = contentHash;
    entity.objeto = objeto;
    entity.valorEstimado =
      raw.valorTotalEstimado != null ? String(raw.valorTotalEstimado) : undefined;
    entity.uf = uf;
    entity.municipio = raw.unidadeOrgao?.municipioNome
      ? String(raw.unidadeOrgao.municipioNome)
      : undefined;
    entity.modalidade = raw.modalidadeNome ? String(raw.modalidadeNome) : undefined;
    entity.situacao = raw.situacaoCompraNome ? String(raw.situacaoCompraNome) : undefined;
    entity.dataPublicacao = raw.dataPublicacaoPncp
      ? new Date(raw.dataPublicacaoPncp)
      : new Date();
    if (raw.dataAberturaProposta) {
      entity.dataAbertura = new Date(String(raw.dataAberturaProposta));
    }
    entity.raw = raw as Record<string, unknown>;

    await this.licitacoes.save(entity);

    try {
      await this.licitacaoIndexer.indexLicitacao({
        id: entity.id,
        objeto: entity.objeto,
        uf: entity.uf,
        valorEstimado: entity.valorEstimado ? Number(entity.valorEstimado) : undefined,
      });
    } catch (err) {
      this.logger.warn(`Indexação Qdrant falhou para ${pncpId}: ${(err as Error).message}`);
    }

    await this.outbox.save(
      this.outbox.create({
        aggregate: 'licitacao',
        eventType: existing ? 'licitacao.atualizada' : 'licitacao.criada',
        payload: { licitacaoId: entity.id, pncpId: entity.pncpId },
      }),
    );

    return true;
  }
}
