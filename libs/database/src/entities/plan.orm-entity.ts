import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('plans')
export class PlanOrmEntity {
  @PrimaryColumn({ type: 'text' })
  id!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'jsonb' })
  limits!: Record<string, unknown>;

  @Column({ name: 'price_cents', type: 'int', default: 0 })
  priceCents!: number;
}
