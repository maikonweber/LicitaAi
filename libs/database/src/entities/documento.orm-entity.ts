import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LicitacaoOrmEntity } from './licitacao.orm-entity';

@Entity('documentos')
@Index(['tenantId', 'status'])
export class DocumentoOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'licitacao_id', type: 'uuid', nullable: true })
  licitacaoId?: string;

  @Column({ type: 'text' })
  nome!: string;

  @Column({ name: 'storage_key', type: 'text' })
  storageKey!: string;

  @Column({ name: 'mime_type', type: 'text', nullable: true })
  mimeType?: string;

  @Column({ name: 'size_bytes', type: 'bigint', nullable: true })
  sizeBytes?: string;

  @Column({ name: 'pncp_doc_id', type: 'text', nullable: true })
  pncpDocId?: string;

  @Column({ type: 'text', default: 'PENDING' })
  status!: string;

  @Column({ type: 'int', nullable: true })
  pages?: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => LicitacaoOrmEntity, (l) => l.documentos)
  @JoinColumn({ name: 'licitacao_id' })
  licitacao?: LicitacaoOrmEntity;
}
