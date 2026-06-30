import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CompletionRequest,
  CompletionResult,
  EmbeddingRequest,
  LlmGateway,
  StructuredRequest,
} from '../domain/llm-gateway';

interface TaskModels {
  summary: string[];
  classify: string[];
  chat: string[];
  embed: string;
}

@Injectable()
export class OpenRouterGateway implements LlmGateway {
  private readonly logger = new Logger(OpenRouterGateway.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;

  private readonly models: TaskModels = {
    summary: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini', 'google/gemini-flash-1.5'],
    classify: ['openai/gpt-4o-mini', 'google/gemini-flash-1.5'],
    chat: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini'],
    embed: 'openai/text-embedding-3-small',
  };

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('OPENROUTER_API_KEY') ?? '';
    this.baseUrl = config.get<string>('OPENROUTER_BASE_URL') ?? 'https://openrouter.ai/api/v1';
  }

  getModelsForTask(task: keyof Omit<TaskModels, 'embed'>): string[] {
    return this.models[task];
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const candidates = req.model ? [req.model] : this.models.chat;
    return this.withFallback(candidates, (model) =>
      this.callChat(model, req.messages, req.temperature, req.maxTokens),
    );
  }

  async completeStructured<T>(
    req: StructuredRequest,
  ): Promise<{ data: T; usage: CompletionResult }> {
    const candidates = req.model ? [req.model] : this.models.summary;
    const result = await this.withFallback(candidates, (model) =>
      this.callChat(model, req.messages, 0.2, 2000, {
        type: 'json_schema',
        json_schema: { name: req.schemaName, strict: true, schema: req.jsonSchema },
      }),
    );

    let parsed: T;
    try {
      parsed = JSON.parse(result.content) as T;
    } catch {
      throw new Error('Resposta da IA não é JSON válido');
    }
    return { data: parsed, usage: result };
  }

  async embed(req: EmbeddingRequest): Promise<number[][]> {
    const model = req.model ?? this.models.embed;
    if (!this.apiKey) {
      this.logger.warn('OPENROUTER_API_KEY ausente — retornando embeddings simulados');
      return req.input.map(() => Array(1536).fill(0));
    }

    const res = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ model, input: req.input }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      throw new Error(`OpenRouter embeddings ${res.status}: ${await res.text()}`);
    }

    const json = (await res.json()) as { data: { embedding: number[] }[] };
    return json.data.map((d) => d.embedding);
  }

  private async withFallback(
    models: string[],
    fn: (model: string) => Promise<CompletionResult>,
  ): Promise<CompletionResult> {
    let lastError: unknown;
    for (const model of models) {
      try {
        return await this.retry(() => fn(model), 2);
      } catch (err) {
        lastError = err;
        this.logger.warn(`Modelo ${model} falhou, tentando fallback: ${(err as Error).message}`);
      }
    }
    throw new Error(`Todos os modelos falharam: ${(lastError as Error)?.message}`);
  }

  private async retry<T>(fn: () => Promise<T>, attempts: number): Promise<T> {
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 500 * Math.pow(2, i) + Math.random() * 200));
      }
    }
    throw lastError;
  }

  private async callChat(
    model: string,
    messages: CompletionRequest['messages'],
    temperature = 0.7,
    maxTokens = 1500,
    responseFormat?: Record<string, unknown>,
  ): Promise<CompletionResult> {
    if (!this.apiKey) {
      this.logger.warn('OPENROUTER_API_KEY ausente — retornando resposta simulada');
      return {
        content: responseFormat ? '{}' : '[IA indisponível: configure OPENROUTER_API_KEY]',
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

    if (!res.ok) {
      throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
    }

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
