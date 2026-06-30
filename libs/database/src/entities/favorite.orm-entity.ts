import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('favorites')
export class FavoriteOrmEntity {
  @PrimaryColumn({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ name: 'licitacao_id', type: 'uuid' })
  licitacaoId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
