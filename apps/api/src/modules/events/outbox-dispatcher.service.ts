import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { In, Repository } from 'typeorm';
import { OutboxEventOrmEntity } from '@licitamais/database';
import { QUEUE_OUTBOX } from '../queue/queue.module';

@Injectable()
export class OutboxDispatcherService implements OnModuleInit {
  private readonly logger = new Logger(OutboxDispatcherService.name);
  private interval?: NodeJS.Timeout;
  private dispatching = false;

  constructor(
    @InjectRepository(OutboxEventOrmEntity)
    private readonly outbox: Repository<OutboxEventOrmEntity>,
    @InjectQueue(QUEUE_OUTBOX) private readonly queue: Queue,
  ) {}

  onModuleInit() {
    this.interval = setInterval(() => this.dispatch().catch((e) => this.logger.error(e)), 2000);
  }

  async dispatch() {
    // setInterval fires on a fixed schedule regardless of whether the previous
    // tick finished. Under a large backlog a single pass can take longer than
    // the 2s period, so without this guard ticks pile up and thrash on the
    // same leading rows instead of making forward progress.
    if (this.dispatching) return;
    this.dispatching = true;
    try {
      const events = await this.outbox.find({
        where: { status: 'PENDING' },
        order: { createdAt: 'ASC' },
        take: 200,
      });
      if (events.length === 0) return;

      // Enqueue the whole batch concurrently instead of one-at-a-time — a
      // sequential await-per-event loop was the throughput bottleneck (each
      // event paid a full Redis + Postgres round trip before the next could
      // start). A failure on one event must not block the rest of the batch,
      // so failures are collected rather than thrown.
      const results = await Promise.allSettled(
        events.map((event) =>
          this.queue.add(event.eventType, event.payload, {
            jobId: event.id,
            removeOnComplete: true,
            removeOnFail: 1000,
          }),
        ),
      );

      const publishedIds: string[] = [];
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') {
          publishedIds.push(events[i].id);
        } else {
          this.logger.error(
            `Failed to enqueue outbox event ${events[i].id} (${events[i].eventType}): ${result.reason}`,
          );
        }
      });

      // One bulk UPDATE instead of N individual saves.
      if (publishedIds.length > 0) {
        await this.outbox.update(
          { id: In(publishedIds) },
          { status: 'PUBLISHED', publishedAt: new Date() },
        );
      }
    } finally {
      this.dispatching = false;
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
