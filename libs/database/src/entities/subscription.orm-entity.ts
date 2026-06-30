import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TenantOrmEntity } from './tenant.orm-entity';
import { PlanOrmEntity } from './plan.orm-entity';

@Entity('subscriptions')
export class SubscriptionOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'plan_id', type: 'text' })
  planId!: string;

  @Column({ type: 'text' })
  provider!: string;

  @Column({ name: 'provider_ref', type: 'text', nullable: true })
  providerRef?: string;

  @Column({ type: 'text' })
  status!: string;

  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt?: Date;

  @Column({ name: 'current_period_end', type: 'timestamptz', nullable: true })
  currentPeriodEnd?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => TenantOrmEntity, (t) => t.subscriptions)
  @JoinColumn({ name: 'tenant_id' })
  tenant!: TenantOrmEntity;

  @ManyToOne(() => PlanOrmEntity)
  @JoinColumn({ name: 'plan_id' })
  plan!: PlanOrmEntity;
}
