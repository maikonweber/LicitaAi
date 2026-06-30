import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { OrgaoOrmEntity } from './orgao.orm-entity';

@Entity('unidades')
export class UnidadeOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'orgao_id', type: 'uuid' })
  orgaoId!: string;

  @Column({ type: 'text', nullable: true })
  codigo?: string;

  @Column({ type: 'text' })
  nome!: string;

  @Column({ type: 'char', length: 2, nullable: true })
  uf?: string;

  @Column({ type: 'text', nullable: true })
  municipio?: string;

  @ManyToOne(() => OrgaoOrmEntity, (o) => o.unidades)
  @JoinColumn({ name: 'orgao_id' })
  orgao!: OrgaoOrmEntity;
}
