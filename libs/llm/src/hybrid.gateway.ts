import { Injectable, Logger } from '@nestjs/common';
import {
  CompletionRequest,
  CompletionResult,
  EmbeddingRequest,
  LlmGateway,
  StreamChunk,
  StructuredRequest,
} from './llm-gateway';
import { LlamaCppGateway } from './llama-cpp.gateway';
import { OpenRouterGateway } from './openrouter.gateway';

/**
 * Local-first, OpenRouter-fallback chat gateway: tries LlamaCppGateway first (free, CPU-only),
 * and on any failure — or an empty/whitespace-only result — falls back to OpenRouterGateway
 * for that single request. Embeddings always go straight to OpenRouter; the local gateway is
 * chat-only.
 *
 * Both concrete gateways are injected directly (not via the LLM_GATEWAY token) to avoid a
 * circular binding, since HybridGateway is itself one of the possible LLM_GATEWAY providers.
 */
@Injectable()
export class HybridGateway implements LlmGateway {
  private readonly logger = new Logger(HybridGateway.name);

  constructor(
    private readonly local: LlamaCppGateway,
    private readonly openRouter: OpenRouterGateway,
  ) {}

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    try {
      const result = await this.local.complete(req);
      if (result.content?.trim()) return result;
      this.logger.warn('Modelo local retornou resposta vazia — usando fallback OpenRouter');
    } catch (e) {
      this.logger.warn(`Modelo local falhou (${(e as Error).message}) — usando fallback OpenRouter`);
    }
    return this.openRouter.complete(req);
  }

  async *stream(req: CompletionRequest): AsyncGenerator<StreamChunk> {
    // Buffer the local stream fully before emitting anything: if it fails partway through we
    // still need to fall back to a clean OpenRouter stream, and a caller can't "unsee" chunks
    // already yielded. This trades a little latency (no chunks reach the caller until the local
    // attempt either succeeds or is known to have failed) for never emitting a mixed/corrupted
    // stream. Good enough for a first version — see the module docstring for the general policy.
    try {
      const buffered: StreamChunk[] = [];
      let sawContent = false;
      for await (const chunk of this.local.stream(req)) {
        buffered.push(chunk);
        if (chunk.delta?.trim()) sawContent = true;
      }
      if (!sawContent) throw new Error('resposta vazia do modelo local');
      yield* buffered;
      return;
    } catch (e) {
      this.logger.warn(`Stream local falhou (${(e as Error).message}) — usando fallback OpenRouter`);
    }
    yield* this.openRouter.stream(req);
  }

  async completeStructured<T>(
    req: StructuredRequest,
  ): Promise<{ data: T; usage: CompletionResult }> {
    try {
      const result = await this.local.completeStructured<T>(req);
      if (!(result.usage.content?.trim())) {
        throw new Error('resposta vazia do modelo local');
      }
      return result;
    } catch (e) {
      this.logger.warn(
        `Structured local falhou (${(e as Error).message}) — usando fallback OpenRouter`,
      );
      return this.openRouter.completeStructured<T>(req);
    }
  }

  async embed(req: EmbeddingRequest): Promise<number[][]> {
    return this.openRouter.embed(req);
  }
}
