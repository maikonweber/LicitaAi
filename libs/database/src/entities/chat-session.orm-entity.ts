import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ChatMessageOrmEntity } from './chat-message.orm-entity';

@Entity('chat_sessions')
export class ChatSessionOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'licitacao_id', type: 'uuid', nullable: true })
  licitacaoId?: string;

  @Column({ type: 'text', nullable: true })
  title?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany(() => ChatMessageOrmEntity, (m) => m.session)
  messages!: ChatMessageOrmEntity[];
}
