import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { LicitacaoOrmEntity } from './licitacao.orm-entity';

@Entity('itens')
export class ItemOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'licitacao_id', type: 'uuid' })
  licitacaoId!: string;

  @Column({ type: 'int', nullable: true })
  numero?: number;

  @Column({ type: 'text', nullable: true })
  descricao?: string;

  @Column({ type: 'numeric', precision: 18, scale: 4, nullable: true })
  quantidade?: string;

  @Column({ name: 'unidade_medida', type: 'text', nullable: true })
  unidadeMedida?: string;

  @Column({ name: 'valor_unitario', type: 'numeric', precision: 18, scale: 2, nullable: true })
  valorUnitario?: string;

  @Column({ type: 'text', nullable: true })
  cnae?: string;

  @ManyToOne(() => LicitacaoOrmEntity, (l) => l.itens)
  @JoinColumn({ name: 'licitacao_id' })
  licitacao!: LicitacaoOrmEntity;
}
