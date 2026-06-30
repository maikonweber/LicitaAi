import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { LicitacaoOrmEntity } from './licitacao.orm-entity';

@Entity('resumos_ia')
@Unique(['tenantId', 'licitacaoId'])
export class ResumoIaOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'licitacao_id', type: 'uuid' })
  licitacaoId!: string;

  @Column({ type: 'text', nullable: true })
  objeto?: string;

  @Column({ type: 'jsonb', nullable: true })
  prazos?: Record<string, unknown>;

  @Column({ type: 'jsonb', nullable: true })
  valor?: Record<string, unknown>;

  @Column({ type: 'jsonb', nullable: true })
  exigencias?: unknown;

  @Column({ name: 'pontos_criticos', type: 'jsonb', nullable: true })
  pontosCriticos?: unknown;

  @Column({ type: 'jsonb', nullable: true })
  checklist?: unknown;

  @Column({ type: 'text', array: true, nullable: true })
  categorias?: string[];

  @Column({ type: 'text', nullable: true })
  risco?: string;

  @Column({ name: 'risco_justificativa', type: 'text', nullable: true })
  riscoJustificativa?: string;

  @Column({ type: 'text', nullable: true })
  model?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => LicitacaoOrmEntity, (l) => l.resumos)
  @JoinColumn({ name: 'licitacao_id' })
  licitacao!: LicitacaoOrmEntity;
}
