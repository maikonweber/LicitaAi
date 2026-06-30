import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { UnidadeOrmEntity } from './unidade.orm-entity';
import { LicitacaoOrmEntity } from './licitacao.orm-entity';

@Entity('orgaos')
export class OrgaoOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text', nullable: true })
  cnpj?: string;

  @Column({ name: 'razao_social', type: 'text' })
  razaoSocial!: string;

  @Column({ type: 'text', nullable: true })
  esfera?: string;

  @Column({ type: 'text', nullable: true })
  poder?: string;

  @Column({ type: 'char', length: 2, nullable: true })
  uf?: string;

  @Column({ type: 'text', nullable: true })
  municipio?: string;

  @OneToMany(() => UnidadeOrmEntity, (u) => u.orgao)
  unidades!: UnidadeOrmEntity[];

  @OneToMany(() => LicitacaoOrmEntity, (l) => l.orgao)
  licitacoes!: LicitacaoOrmEntity[];
}
