import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TenantOrmEntity } from './tenant.orm-entity';
import { UserOrmEntity } from './user.orm-entity';

@Entity('memberships')
@Unique(['tenantId', 'userId'])
export class MembershipOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ type: 'text' })
  role!: string;

  @Column({ type: 'text', default: 'ACTIVE' })
  status!: string;

  @ManyToOne(() => TenantOrmEntity, (t) => t.memberships)
  @JoinColumn({ name: 'tenant_id' })
  tenant!: TenantOrmEntity;

  @ManyToOne(() => UserOrmEntity, (u) => u.memberships)
  @JoinColumn({ name: 'user_id' })
  user!: UserOrmEntity;
}
