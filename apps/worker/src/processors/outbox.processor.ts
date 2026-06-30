import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_OUTBOX } from '../queues/queue.constants';

@Processor(QUEUE_OUTBOX)
export class OutboxProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboxProcessor.name);

  async process(job: Job) {
    this.logger.log(`Evento ${job.name} recebido: ${JSON.stringify(job.data)}`);
    // Roteamento para filas IA/RAG/Alertas conforme eventType
    return { processed: true };
  }
}
