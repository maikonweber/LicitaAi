import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('invoices')
@Index(['tenantId', 'createdAt'])
export class InvoiceOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'subscription_id', type: 'uuid', nullable: true })
  subscriptionId?: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount!: string;

  @Column({ type: 'text', default: 'BRL' })
  currency!: string;

  @Column({ type: 'text' })
  status!: string;

  @Column({ name: 'provider_ref', type: 'text', nullable: true, unique: true })
  providerRef?: string;

  @Column({ name: 'invoice_url', type: 'text', nullable: true })
  invoiceUrl?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
