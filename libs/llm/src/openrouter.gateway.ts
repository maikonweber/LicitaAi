import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  buildChatModelChain,
  DEFAULT_FREE_CHAT_MODELS,
  Env,
} from '@licitamais/config';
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
  private readonly embedModel: string;
  private readonly chatCascade: string[];

  constructor(private readonly config: ConfigService<Env, true>) {
    this.apiKey = config.get('OPENROUTER_API_KEY') ?? '';
    this.baseUrl = config.get('OPENROUTER_BASE_URL') ?? 'https://openrouter.ai/api/v1';
    this.embedModel =
      config.get('OPENROUTER_EMBED_MODEL') ?? 'openai/text-embedding-3-small';
    this.chatCascade = buildChatModelChain({
      OPENROUTER_CHAT_MODEL: config.get('OPENROUTER_CHAT_MODEL'),
      OPENROUTER_CHAT_MODELS: config.get('OPENROUTER_CHAT_MODELS'),
    } as Env);
    this.logger.log(
      `OpenRouter cascade: ${this.chatCascade.join(' → ') || DEFAULT_FREE_CHAT_MODELS.join(' → ')}`,
    );
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const models = buildChatModelChain(
      {
        OPENROUTER_CHAT_MODEL: this.config.get('OPENROUTER_CHAT_MODEL'),
        OPENROUTER_CHAT_MODELS: this.config.get('OPENROUTER_CHAT_MODELS'),
      } as Env,
      req.model,
    );
    return this.withFallback(models, (m) =>
      this.callChat(m, req.messages, req.temperature, req.maxTokens),
    );
  }

  async *stream(req: CompletionRequest): AsyncGenerator<StreamChunk> {
    const models = buildChatModelChain(
      {
        OPENROUTER_CHAT_MODEL: this.config.get('OPENROUTER_CHAT_MODEL'),
        OPENROUTER_CHAT_MODELS: this.config.get('OPENROUTER_CHAT_MODELS'),
      } as Env,
      req.model,
    );

    if (!this.apiKey) {
      const mock = 'Resposta simulada em streaming para desenvolvimento local.';
      for (const word of mock.split(' ')) {
        yield { delta: word + ' ' };
        await sleep(40);
      }
      yield {
        delta: '',
        done: true,
        model: `${models[0]} (mock)`,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
      };
      return;
    }

    const errors: string[] = [];
    for (const model of models) {
      try {
        yield* this.streamOnce(model, req);
        return;
      } catch (e) {
        const msg = (e as Error).message;
        errors.push(`${model}: ${msg}`);
        this.logger.warn(`Stream fallback ${model}: ${msg}`);
      }
    }
    throw new Error(`Todos os modelos falharam no stream: ${errors.join(' | ')}`);
  }

  async completeStructured<T>(
    req: StructuredRequest,
  ): Promise<{ data: T; usage: CompletionResult }> {
    const models = buildChatModelChain(
      {
        OPENROUTER_CHAT_MODEL: this.config.get('OPENROUTER_CHAT_MODEL'),
        OPENROUTER_CHAT_MODELS: this.config.get('OPENROUTER_CHAT_MODELS'),
      } as Env,
      req.model,
    );

    const messagesWithJsonHint = [
      ...req.messages,
      {
        role: 'system' as const,
        content:
          `Responda APENAS com um único objeto JSON válido (sem markdown) conforme o schema "${req.schemaName}".`,
      },
    ];

    const formats: Array<Record<string, unknown> | undefined> = [
      {
        type: 'json_schema',
        json_schema: {
          name: req.schemaName,
          strict: true,
          schema: req.jsonSchema,
        },
      },
      { type: 'json_object' },
      undefined, // plain prompt fallback for models without response_format
    ];

    const errors: string[] = [];
    for (const format of formats) {
      try {
        const result = await this.withFallback(models, (m) =>
          this.callChat(m, messagesWithJsonHint, 0.2, 2000, format),
        );
        const data = parseJsonContent<T>(result.content);
        return { data, usage: result };
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    throw new Error(`Resposta da IA não é JSON válido (${errors.join(' | ')})`);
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

  private async *streamOnce(
    model: string,
    req: CompletionRequest,
  ): AsyncGenerator<StreamChunk> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model,
        messages: req.messages,
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxTokens ?? 1500,
        stream: true,
        provider: { sort: 'price' },
      }),
      signal: AbortSignal.timeout(90000),
    });

    if (!res.ok || !res.body) {
      throw new Error(`OpenRouter stream ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let tokensOut = 0;
    let sawContent = false;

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
          if (!sawContent) throw new Error('empty stream response');
          yield { delta: '', done: true, model, tokensIn: 0, tokensOut, costUsd: 0 };
          return;
        }
        try {
          const json = JSON.parse(payload) as {
            choices?: {
              delta?: { content?: string };
              finish_reason?: string | null;
            }[];
            error?: { message?: string };
          };
          if (json.error?.message) {
            throw new Error(json.error.message);
          }
          if (json.choices?.[0]?.finish_reason === 'error') {
            throw new Error('finish_reason=error');
          }
          const delta = json.choices?.[0]?.delta?.content ?? '';
          if (delta) {
            sawContent = true;
            tokensOut += 1;
            yield { delta };
          }
        } catch (e) {
          if (e instanceof SyntaxError) continue;
          throw e;
        }
      }
    }

    if (!sawContent) throw new Error('empty stream response');
    yield { delta: '', done: true, model, tokensIn: 0, tokensOut, costUsd: 0 };
  }

  private async withFallback(
    models: string[],
    fn: (model: string) => Promise<CompletionResult>,
  ): Promise<CompletionResult> {
    const errors: string[] = [];
    for (const model of models) {
      try {
        const result = await fn(model);
        if (!result.content?.trim()) {
          throw new Error('empty content');
        }
        return result;
      } catch (e) {
        const msg = (e as Error).message;
        errors.push(`${model}: ${msg}`);
        this.logger.warn(`Fallback ${model}: ${msg}`);
      }
    }
    throw new Error(`Todos os modelos falharam: ${errors.join(' | ')}`);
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
        provider: { sort: 'price' },
        ...(responseFormat ? { response_format: responseFormat } : {}),
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`OpenRouter ${res.status} ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      choices: {
        message?: { content?: string };
        finish_reason?: string | null;
      }[];
      error?: { message?: string };
      usage?: {
        prompt_tokens: number;
        completion_tokens: number;
        total_cost?: number;
      };
    };
    if (json.error?.message) throw new Error(json.error.message);
    if (json.choices?.[0]?.finish_reason === 'error') {
      throw new Error('finish_reason=error');
    }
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

function parseJsonContent<T>(raw: string): T {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // fenced ```json ... ``` or first {...} block
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as T;
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    }
    throw new Error('Resposta da IA não é JSON válido');
  }
}
