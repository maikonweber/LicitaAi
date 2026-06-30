import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiUsageOrmEntity } from '@licitamais/database';
import { LlmModule as LlmLibModule } from '@licitamais/llm';
import { AiUsageService } from './application/ai-usage.service';

@Module({
  imports: [LlmLibModule, TypeOrmModule.forFeature([AiUsageOrmEntity])],
  providers: [AiUsageService],
  exports: [AiUsageService, LlmLibModule],
})
export class LlmModule {}
