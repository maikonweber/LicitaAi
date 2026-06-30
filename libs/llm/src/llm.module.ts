import { Global, Module } from '@nestjs/common';
import { LLM_GATEWAY } from './llm-gateway';
import { OpenRouterGateway } from './openrouter.gateway';

@Global()
@Module({
  providers: [
    { provide: LLM_GATEWAY, useClass: OpenRouterGateway },
    OpenRouterGateway,
  ],
  exports: [LLM_GATEWAY, OpenRouterGateway],
})
export class LlmModule {}
