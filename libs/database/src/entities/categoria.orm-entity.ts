import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { LicitacaoOrmEntity } from './licitacao.orm-entity';

@Entity('categorias')
export class CategoriaOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text', unique: true })
  nome!: string;

  @OneToMany(() => LicitacaoOrmEntity, (l) => l.categoria)
  licitacoes!: LicitacaoOrmEntity[];
}
