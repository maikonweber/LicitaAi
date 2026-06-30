import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CompletionRequest,
  CompletionResult,
  EmbeddingRequest,
  LlmGateway,
  StreamChunk,
  StructuredRequest,
} from './llm-gateway';

@Injectable()
export class OpenRouterGateway implements LlmGateway {
  private readonly logger = new Logger(OpenRouterGateway.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly embedModel = 'openai/text-embedding-3-small';

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('OPENROUTER_API_KEY') ?? '';
    this.baseUrl = config.get<string>('OPENROUTER_BASE_URL') ?? 'https://openrouter.ai/api/v1';
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const models = req.model
      ? [req.model]
      : ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini'];
    return this.withFallback(models, (m) =>
      this.callChat(m, req.messages, req.temperature, req.maxTokens),
    );
  }

  async *stream(req: CompletionRequest): AsyncGenerator<StreamChunk> {
    const model = req.model ?? 'openai/gpt-4o-mini';
    if (!this.apiKey) {
      const mock = 'Resposta simulada em streaming para desenvolvimento local.';
      for (const word of mock.split(' ')) {
        yield { delta: word + ' ' };
        await sleep(40);
      }
      yield { delta: '', done: true, model: `${model} (mock)`, tokensIn: 0, tokensOut: 0, costUsd: 0 };
      return;
    }

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model,
        messages: req.messages,
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 1500,
        stream: true,
      }),
    });

    if (!res.ok || !res.body) {
      throw new Error(`OpenRouter stream ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let tokensOut = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === '[DONE]') {
          yield { delta: '', done: true, model, tokensIn: 0, tokensOut, costUsd: 0 };
          return;
        }
        try {
          const json = JSON.parse(payload) as {
            choices?: { delta?: { content?: string } }[];
          };
          const delta = json.choices?.[0]?.delta?.content ?? '';
          if (delta) {
            tokensOut += 1;
            yield { delta };
          }
        } catch {
          // ignora linhas malformadas
        }
      }
    }

    yield { delta: '', done: true, model, tokensIn: 0, tokensOut, costUsd: 0 };
  }

  async completeStructured<T>(
    req: StructuredRequest,
  ): Promise<{ data: T; usage: CompletionResult }> {
    const models = req.model
      ? [req.model]
      : ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini'];
    const result = await this.withFallback(models, (m) =>
      this.callChat(m, req.messages, 0.2, 2000, {
        type: 'json_schema',
        json_schema: { name: req.schemaName, strict: true, schema: req.jsonSchema },
      }),
    );
    try {
      return { data: JSON.parse(result.content) as T, usage: result };
    } catch {
      throw new Error('Resposta da IA não é JSON válido');
    }
  }

  async embed(req: EmbeddingRequest): Promise<number[][]> {
    const model = req.model ?? this.embedModel;
    if (!this.apiKey) {
      this.logger.warn('OPENROUTER_API_KEY ausente — embeddings simulados');
      return req.input.map(() => Array(1536).fill(0));
    }
    const res = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ model, input: req.input }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`OpenRouter embeddings ${res.status}`);
    const json = (await res.json()) as { data: { embedding: number[] }[] };
    return json.data.map((d) => d.embedding);
  }

  private async withFallback(
    models: string[],
    fn: (model: string) => Promise<CompletionResult>,
  ): Promise<CompletionResult> {
    let last: unknown;
    for (const model of models) {
      try {
        return await fn(model);
      } catch (e) {
        last = e;
        this.logger.warn(`Fallback ${model}: ${(e as Error).message}`);
      }
    }
    throw new Error(`Todos os modelos falharam: ${(last as Error)?.message}`);
  }

  private async callChat(
    model: string,
    messages: CompletionRequest['messages'],
    temperature = 0.7,
    maxTokens = 1500,
    responseFormat?: Record<string, unknown>,
  ): Promise<CompletionResult> {
    if (!this.apiKey) {
      return {
        content: responseFormat ? '{}' : '[IA indisponível]',
        model: `${model} (mock)`,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
      };
    }
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(responseFormat ? { response_format: responseFormat } : {}),
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
    const json = (await res.json()) as {
      choices: { message: { content: string } }[];
      usage?: { prompt_tokens: number; completion_tokens: number; total_cost?: number };
    };
    return {
      content: json.choices[0]?.message?.content ?? '',
      model,
      tokensIn: json.usage?.prompt_tokens ?? 0,
      tokensOut: json.usage?.completion_tokens ?? 0,
      costUsd: json.usage?.total_cost ?? 0,
    };
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://licitamais.ai',
      'X-Title': 'LicitaMais AI',
    };
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
