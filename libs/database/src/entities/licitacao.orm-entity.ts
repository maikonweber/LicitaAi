import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { OrgaoOrmEntity } from './orgao.orm-entity';
import { UnidadeOrmEntity } from './unidade.orm-entity';
import { CategoriaOrmEntity } from './categoria.orm-entity';
import { ItemOrmEntity } from './item.orm-entity';
import { DocumentoOrmEntity } from './documento.orm-entity';
import { ResumoIaOrmEntity } from './resumo-ia.orm-entity';

@Entity('licitacoes')
@Index(['pncpId'], { unique: true })
@Index(['uf', 'valorEstimado'])
@Index(['dataPublicacao'])
export class LicitacaoOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'pncp_id', type: 'text' })
  pncpId!: string;

  @Column({ name: 'content_hash', type: 'text' })
  contentHash!: string;

  @Column({ name: 'orgao_id', type: 'uuid', nullable: true })
  orgaoId?: string;

  @Column({ name: 'unidade_id', type: 'uuid', nullable: true })
  unidadeId?: string;

  @Column({ name: 'categoria_id', type: 'uuid', nullable: true })
  categoriaId?: string;

  @Column({ type: 'text' })
  objeto!: string;

  @Column({ type: 'text', nullable: true })
  modalidade?: string;

  @Column({ type: 'text', nullable: true })
  situacao?: string;

  @Column({ name: 'valor_estimado', type: 'numeric', precision: 18, scale: 2, nullable: true })
  valorEstimado?: string;

  @Column({ type: 'char', length: 2, nullable: true })
  uf?: string;

  @Column({ type: 'text', nullable: true })
  municipio?: string;

  @Column({ name: 'data_publicacao', type: 'timestamptz' })
  dataPublicacao!: Date;

  @Column({ name: 'data_abertura', type: 'timestamptz', nullable: true })
  dataAbertura?: Date;

  @Column({ name: 'data_atualizacao', type: 'timestamptz', nullable: true })
  dataAtualizacao?: Date;

  @Column({ type: 'jsonb', nullable: true })
  raw?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => OrgaoOrmEntity, (o) => o.licitacoes)
  @JoinColumn({ name: 'orgao_id' })
  orgao?: OrgaoOrmEntity;

  @ManyToOne(() => UnidadeOrmEntity)
  @JoinColumn({ name: 'unidade_id' })
  unidade?: UnidadeOrmEntity;

  @ManyToOne(() => CategoriaOrmEntity, (c) => c.licitacoes)
  @JoinColumn({ name: 'categoria_id' })
  categoria?: CategoriaOrmEntity;

  @OneToMany(() => ItemOrmEntity, (i) => i.licitacao)
  itens!: ItemOrmEntity[];

  @OneToMany(() => DocumentoOrmEntity, (d) => d.licitacao)
  documentos!: DocumentoOrmEntity[];

  @OneToMany(() => ResumoIaOrmEntity, (r) => r.licitacao)
  resumos!: ResumoIaOrmEntity[];
}
