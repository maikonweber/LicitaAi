import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ChatSessionOrmEntity } from './chat-session.orm-entity';

@Entity('chat_messages')
export class ChatMessageOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId!: string;

  @Column({ type: 'text' })
  role!: string;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'jsonb', nullable: true })
  citations?: unknown;

  @Column({ name: 'tokens_in', type: 'int', nullable: true })
  tokensIn?: number;

  @Column({ name: 'tokens_out', type: 'int', nullable: true })
  tokensOut?: number;

  @Column({ name: 'cost_usd', type: 'numeric', precision: 10, scale: 6, nullable: true })
  costUsd?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => ChatSessionOrmEntity, (s) => s.messages)
  @JoinColumn({ name: 'session_id' })
  session!: ChatSessionOrmEntity;
}
