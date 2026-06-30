import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatMessageOrmEntity, ChatSessionOrmEntity } from '@licitamais/database';
import { LlmModule } from '../llm/llm.module';
import { BillingModule } from '../billing/billing.module';
import { ChatController } from './interface/chat.controller';
import { ChatService } from './application/chat.service';
import { RagModule } from '../rag/rag.module';

@Module({
  imports: [
    LlmModule,
    BillingModule,
    RagModule,
    TypeOrmModule.forFeature([ChatSessionOrmEntity, ChatMessageOrmEntity]),
  ],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
