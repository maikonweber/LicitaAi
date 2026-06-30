export interface DomainEventPayload {
  [key: string]: unknown;
}

export abstract class DomainEvent {
  readonly id: string;
  readonly occurredAt: Date;
  readonly version = 1;

  constructor(
    readonly type: string,
    readonly aggregateId: string,
    readonly tenantId: string | null,
    readonly payload: DomainEventPayload,
    readonly correlationId?: string,
  ) {
    this.id = crypto.randomUUID();
    this.occurredAt = new Date();
  }

  toEnvelope() {
    return {
      id: this.id,
      type: this.type,
      version: this.version,
      occurredAt: this.occurredAt.toISOString(),
      tenantId: this.tenantId,
      aggregateId: this.aggregateId,
      correlationId: this.correlationId,
      payload: this.payload,
    };
  }
}
