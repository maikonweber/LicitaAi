import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('doc_chunks')
@Index(['documentoId', 'chunkIndex'])
export class DocChunkOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'documento_id', type: 'uuid' })
  documentoId!: string;

  @Column({ name: 'licitacao_id', type: 'uuid', nullable: true })
  licitacaoId?: string;

  @Column({ name: 'chunk_index', type: 'int' })
  chunkIndex!: number;

  @Column({ type: 'int', nullable: true })
  page?: number;

  @Column({ type: 'text' })
  content!: string;

  @Column({ name: 'qdrant_point_id', type: 'uuid' })
  qdrantPointId!: string;

  @Column({ name: 'token_count', type: 'int', nullable: true })
  tokenCount?: number;
}
