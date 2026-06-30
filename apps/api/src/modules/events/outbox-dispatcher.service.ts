import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { OutboxEventOrmEntity } from '@licitamais/database';
import { QUEUE_OUTBOX } from '../queue/queue.module';

@Injectable()
export class OutboxDispatcherService implements OnModuleInit {
  private readonly logger = new Logger(OutboxDispatcherService.name);
  private interval?: NodeJS.Timeout;

  constructor(
    @InjectRepository(OutboxEventOrmEntity)
    private readonly outbox: Repository<OutboxEventOrmEntity>,
    @InjectQueue(QUEUE_OUTBOX) private readonly queue: Queue,
  ) {}

  onModuleInit() {
    this.interval = setInterval(() => this.dispatch().catch((e) => this.logger.error(e)), 2000);
  }

  async dispatch() {
    const events = await this.outbox.find({
      where: { status: 'PENDING' },
      order: { createdAt: 'ASC' },
      take: 50,
    });

    for (const event of events) {
      await this.queue.add(event.eventType, event.payload, {
        jobId: event.id,
        removeOnComplete: true,
      });
      event.status = 'PUBLISHED';
      event.publishedAt = new Date();
      await this.outbox.save(event);
    }
  }

  async saveEvent(input: {
    tenantId?: string;
    aggregate: string;
    eventType: string;
    payload: Record<string, unknown>;
  }) {
    const event = this.outbox.create({
      tenantId: input.tenantId,
      aggregate: input.aggregate,
      eventType: input.eventType,
      payload: input.payload,
    });
    return this.outbox.save(event);
  }
}
