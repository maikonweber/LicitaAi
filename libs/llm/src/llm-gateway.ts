export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionRequest {
  messages: LlmMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface CompletionResult {
  content: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export interface StreamChunk {
  delta: string;
  done?: boolean;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
}

export interface StructuredRequest {
  messages: LlmMessage[];
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  model?: string;
}

export interface EmbeddingRequest {
  input: string[];
  model?: string;
}

export interface LlmGateway {
  complete(req: CompletionRequest): Promise<CompletionResult>;
  stream(req: CompletionRequest): AsyncGenerator<StreamChunk>;
  completeStructured<T>(req: StructuredRequest): Promise<{ data: T; usage: CompletionResult }>;
  embed(req: EmbeddingRequest): Promise<number[][]>;
}

export const LLM_GATEWAY = Symbol('LLM_GATEWAY');
