import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiUsageOrmEntity } from '@licitamais/database';
import { LLM_GATEWAY } from './domain/llm-gateway';
import { OpenRouterGateway } from './infrastructure/openrouter.gateway';
import { AiUsageService } from './application/ai-usage.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([AiUsageOrmEntity])],
  providers: [
    { provide: LLM_GATEWAY, useClass: OpenRouterGateway },
    OpenRouterGateway,
    AiUsageService,
  ],
  exports: [LLM_GATEWAY, OpenRouterGateway, AiUsageService],
})
export class LlmModule {}
