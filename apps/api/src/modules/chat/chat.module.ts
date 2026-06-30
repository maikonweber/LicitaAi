import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatMessageOrmEntity, ChatSessionOrmEntity } from '@licitamais/database';
import { ChatController } from './interface/chat.controller';
import { ChatService } from './application/chat.service';
import { RagModule } from '../rag/rag.module';

@Module({
  imports: [TypeOrmModule.forFeature([ChatSessionOrmEntity, ChatMessageOrmEntity]), RagModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
