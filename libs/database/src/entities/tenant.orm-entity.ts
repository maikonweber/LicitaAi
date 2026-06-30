import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { MembershipOrmEntity } from './membership.orm-entity';
import { SubscriptionOrmEntity } from './subscription.orm-entity';

@Entity('tenants')
export class TenantOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text', unique: true })
  slug!: string;

  @Column({ type: 'text', default: 'TRIAL' })
  status!: string;

  @Column({ type: 'text', default: 'SHARED' })
  tier!: string;

  @Column({ type: 'jsonb', default: {} })
  settings!: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @OneToMany(() => MembershipOrmEntity, (m) => m.tenant)
  memberships!: MembershipOrmEntity[];

  @OneToMany(() => SubscriptionOrmEntity, (s) => s.tenant)
  subscriptions!: SubscriptionOrmEntity[];
}
