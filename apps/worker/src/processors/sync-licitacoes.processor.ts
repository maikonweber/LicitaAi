import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job } from 'bullmq';
import { createHash } from 'crypto';
import { LicitacaoOrmEntity, OutboxEventOrmEntity } from '@licitamais/database';
import { LicitacaoIndexerService } from '@licitamais/rag-core';
import { QUEUE_SYNC_LICITACOES } from '../queues/queue.constants';
import { PncpClient } from '../pncp/pncp.client';

@Processor(QUEUE_SYNC_LICITACOES)
export class SyncLicitacoesProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncLicitacoesProcessor.name);

  constructor(
    private readonly pncp: PncpClient,
    private readonly licitacaoIndexer: LicitacaoIndexerService,
    @InjectRepository(LicitacaoOrmEntity) private readonly licitacoes: Repository<LicitacaoOrmEntity>,
    @InjectRepository(OutboxEventOrmEntity) private readonly outbox: Repository<OutboxEventOrmEntity>,
  ) {
    super();
  }

  async process(job: Job) {
    this.logger.log(`Sync licitações job ${job.id}`);
    const response = await this.pncp.fetchLicitacoes({ pagina: 1, tamanhoPagina: 20 });
    const items = response.data ?? [];

    for (const raw of items) {
      const pncpId = String(raw.numeroControlePNCP ?? raw.id ?? '');
      if (!pncpId) continue;

      const contentHash = createHash('sha256').update(JSON.stringify(raw)).digest('hex');
      const existing = await this.licitacoes.findOne({ where: { pncpId } });

      if (existing && existing.contentHash === contentHash) continue;

      const entity = existing ?? this.licitacoes.create({ pncpId });
      entity.contentHash = contentHash;
      entity.objeto = String(raw.objetoCompra ?? raw.objeto ?? 'Sem objeto');
      entity.valorEstimado = raw.valorTotalEstimado != null ? String(raw.valorTotalEstimado) : undefined;
      entity.dataPublicacao = raw.dataPublicacaoPncp
        ? new Date(raw.dataPublicacaoPncp)
        : new Date();
      entity.raw = raw as Record<string, unknown>;

      await this.licitacoes.save(entity);

      await this.licitacaoIndexer.indexLicitacao({
        id: entity.id,
        objeto: entity.objeto,
        uf: entity.uf,
        valorEstimado: entity.valorEstimado ? Number(entity.valorEstimado) : undefined,
      });

      await this.outbox.save(
        this.outbox.create({
          aggregate: 'licitacao',
          eventType: existing ? 'licitacao.atualizada' : 'licitacao.criada',
          payload: { licitacaoId: entity.id, pncpId: entity.pncpId },
        }),
      );
    }

    return { synced: items.length };
  }
}
