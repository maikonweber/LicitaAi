import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity('tenant_keywords')
@Index(['tenantId', 'active'])
@Unique(['tenantId', 'keywordNormalized', 'ufKey'])
export class TenantKeywordOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ type: 'text' })
  keyword!: string;

  /** lower(trim(keyword)) for uniqueness */
  @Column({ name: 'keyword_normalized', type: 'text' })
  keywordNormalized!: string;

  @Column({ type: 'char', length: 2, nullable: true })
  uf?: string | null;

  /** coalesce(uf, '') for unique constraint */
  @Column({ name: 'uf_key', type: 'text', default: '' })
  ufKey!: string;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
