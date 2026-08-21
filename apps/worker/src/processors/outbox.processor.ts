import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import {
  QUEUE_OUTBOX,
  QUEUE_IA,
  QUEUE_RAG,
  QUEUE_ALERTS,
} from '../queues/queue.constants';

@Processor(QUEUE_OUTBOX)
export class OutboxProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboxProcessor.name);

  constructor(
    @InjectQueue(QUEUE_IA) private readonly ia: Queue,
    @InjectQueue(QUEUE_RAG) private readonly rag: Queue,
    @InjectQueue(QUEUE_ALERTS) private readonly alerts: Queue,
  ) {
    super();
  }

  async process(job: Job) {
    const eventType = job.name;
    const payload = (job.data ?? {}) as Record<string, unknown>;
    this.logger.log(`Outbox event ${eventType} job=${job.id}`);

    const targets: Array<{ queue: Queue; name: string }> = [];

    if (
      eventType.includes('licitacao') ||
      eventType.includes('resumo') ||
      eventType === 'ia.process' ||
      eventType.startsWith('ia.')
    ) {
      targets.push({ queue: this.ia, name: 'process' });
    }

    if (eventType.includes('licitacao')) {
      targets.push({ queue: this.alerts, name: 'dispatch' });
    }

    if (
      eventType.includes('documento') ||
      eventType.includes('index') ||
      eventType === 'rag.index' ||
      eventType.startsWith('rag.')
    ) {
      targets.push({ queue: this.rag, name: 'index' });
    }

    if (
      eventType.includes('alerta') ||
      eventType.includes('alert') ||
      eventType.startsWith('alerts.')
    ) {
      targets.push({ queue: this.alerts, name: 'dispatch' });
    }

    // Default fan-out for domain upserts
    if (targets.length === 0 && (eventType.includes('criada') || eventType.includes('atualizada'))) {
      targets.push({ queue: this.ia, name: 'process' });
      targets.push({ queue: this.alerts, name: 'dispatch' });
    }

    for (const t of targets) {
      await t.queue.add(
        t.name,
        { eventType, ...payload },
        {
          jobId: `${job.id}-${t.queue.name}`,
          removeOnComplete: 1000,
          removeOnFail: 1000,
          attempts: Number(process.env.QUEUE_MAX_ATTEMPTS ?? 5),
          backoff: { type: 'exponential', delay: 2000 },
        },
      );
    }

    return { processed: true, routed: targets.map((t) => t.queue.name) };
  }
}
