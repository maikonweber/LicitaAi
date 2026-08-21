import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '@licitamais/config';
import { LLM_GATEWAY, LlmGateway } from './llm-gateway';
import { OpenRouterGateway } from './openrouter.gateway';
import { LlamaCppGateway } from './llama-cpp.gateway';
import { HybridGateway } from './hybrid.gateway';

@Global()
@Module({
  providers: [
    OpenRouterGateway,
    LlamaCppGateway,
    HybridGateway,
    {
      provide: LLM_GATEWAY,
      useFactory: (
        config: ConfigService<Env, true>,
        openRouter: OpenRouterGateway,
        llamaCpp: LlamaCppGateway,
        hybrid: HybridGateway,
      ): LlmGateway => {
        const provider = config.get('LLM_PROVIDER');
        switch (provider) {
          case 'llamacpp':
            return llamaCpp;
          case 'hybrid':
            return hybrid;
          case 'openrouter':
          default:
            return openRouter;
        }
      },
      inject: [ConfigService, OpenRouterGateway, LlamaCppGateway, HybridGateway],
    },
  ],
  exports: [LLM_GATEWAY, OpenRouterGateway, LlamaCppGateway, HybridGateway],
})
export class LlmModule {}
