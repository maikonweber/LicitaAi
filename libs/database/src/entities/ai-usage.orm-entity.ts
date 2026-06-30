import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('ai_usage')
@Index(['tenantId', 'createdAt'])
export class AiUsageOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'text' })
  feature!: string;

  @Column({ type: 'text', nullable: true })
  model?: string;

  @Column({ name: 'tokens_in', type: 'int', nullable: true })
  tokensIn?: number;

  @Column({ name: 'tokens_out', type: 'int', nullable: true })
  tokensOut?: number;

  @Column({ name: 'cost_usd', type: 'numeric', precision: 10, scale: 6, nullable: true })
  costUsd?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
