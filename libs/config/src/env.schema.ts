import { z } from 'zod';

const boolish = z
  .string()
  .transform((v) => v === 'true')
  .default('false');

export const DEFAULT_FREE_CHAT_MODELS = [
  'google/gemma-3-27b-it',
  'meta-llama/llama-3.3-70b-instruct',
  'qwen/qwen3-8b',
] as const;

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  API_PREFIX: z.string().default('v1'),

  /** Preferred full URL; when set, overrides DATABASE_* pieces in getDatabaseUrl(). */
  DATABASE_URL: z.string().optional(),
  DATABASE_HOST: z.string().default('localhost'),
  DATABASE_PORT: z.coerce.number().default(5432),
  DATABASE_USER: z.string().default('licita'),
  DATABASE_PASSWORD: z.string().default('licita'),
  DATABASE_NAME: z.string().default('licitamais'),
  /** Isolated schema on shared Postgres (VPS fallback when CREATEDB denied). */
  DATABASE_SCHEMA: z.string().default('public'),
  DATABASE_SSL: boolish,
  /** Explicit override; unset → sync only when NODE_ENV !== production. */
  TYPEORM_SYNC: z.enum(['true', 'false']).optional(),

  REDIS_URL: z.string().optional(),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  BULLMQ_PREFIX: z.string().default('licitamais'),

  JWT_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),

  QDRANT_URL: z.string().url().default('http://localhost:6333'),

  S3_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_ACCESS_KEY: z.string().default('minio'),
  S3_SECRET_KEY: z.string().default('minio12345'),
  S3_BUCKET: z.string().default('licitamais'),
  S3_REGION: z.string().default('us-east-1'),

  /** GCS HMAC (S3-compatible). When all three set, storage prefers GCS. */
  GCP_SERVICE_ACCOUNT_ACCESS_KEY: z.string().optional(),
  GCP_SERVICE_ACCOUNT_SECRET: z.string().optional(),
  GCP_BUCKET_NAME: z.string().optional(),
  GCP_STORAGE_BASE_URL: z.string().default('https://storage.googleapis.com'),
  GCP_SIGNED_URL_TTL_SEC: z.coerce.number().default(604800),

  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_CHAT_MODEL: z.string().optional(),
  OPENROUTER_CHAT_MODELS: z.string().optional(),
  OPENROUTER_EMBED_MODEL: z.string().default('openai/text-embedding-3-small'),

  /** Chat gateway strategy: local-only, OpenRouter-only, or local-first with OpenRouter fallback. */
  LLM_PROVIDER: z.enum(['openrouter', 'llamacpp', 'hybrid']).default('openrouter'),
  /** Path to a local GGUF model file (relative to repo root or absolute), used when LLM_PROVIDER is 'llamacpp' or 'hybrid'. */
  LOCAL_LLM_MODEL_PATH: z.string().default('./models/qwen2.5-3b-instruct-q4_k_m.gguf'),
  /**
   * Minimum MemAvailable (MB, per /proc/meminfo) required before LlamaCppGateway will lazily
   * load the local model. Below this, it throws immediately so HybridGateway falls back to
   * OpenRouter instead of risking an OOM on a shared, swap-less host. See llama-cpp.gateway.ts
   * for the full justification of the default.
   */
  LOCAL_LLM_MIN_FREE_MEM_MB: z.coerce.number().default(2048),

  PNCP_BASE_URL: z
    .string()
    .url()
    .default('https://pncp.gov.br/api/consulta'),
  /** Rolling window (days) for PNCP publicacao sync */
  PNCP_SYNC_DAYS: z.coerce.number().default(3),
  /** Comma-separated codigoModalidadeContratacao (6 = Pregão Eletrônico) */
  PNCP_MODALIDADES: z.string().default('6,8,5'),
  PNCP_PAGE_SIZE: z.coerce.number().default(50),
  /** Max active watch keywords per tenant */
  KEYWORDS_MAX_PER_TENANT: z.coerce.number().default(10),

  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_FROM: z.string().default('noreply@licitamais.ai'),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM: z.string().optional(),
  APP_URL: z.string().url().default('http://localhost:3001'),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),
  STRIPE_PRICE_BUSINESS: z.string().optional(),
  STRIPE_SUCCESS_URL: z.string().url().default('http://localhost:3001/billing/success'),
  STRIPE_CANCEL_URL: z.string().url().default('http://localhost:3001/billing/cancel'),

  CORS_ORIGINS: z.string().default('http://localhost:3001'),

  /** empty | none | api → no processors; * | all → all roles; comma list otherwise */
  NEST_WORKER_ROLES: z.string().default('*'),
  QUEUE_MAX_ATTEMPTS: z.coerce.number().default(5),
  QUEUE_CONCURRENCY_SYNC: z.coerce.number().default(1),
  QUEUE_CONCURRENCY_DOCS: z.coerce.number().default(1),
  QUEUE_CONCURRENCY_IA: z.coerce.number().default(1),
  QUEUE_CONCURRENCY_RAG: z.coerce.number().default(1),
  QUEUE_CONCURRENCY_ALERTS: z.coerce.number().default(1),
  QUEUE_CONCURRENCY_OUTBOX: z.coerce.number().default(1),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuração inválida:\n${formatted}`);
  }
  return result.data;
}

export function getDatabaseUrl(env: Env): string {
  if (env.DATABASE_URL?.trim()) {
    return env.DATABASE_URL.trim();
  }
  const ssl = env.DATABASE_SSL ? '?sslmode=require' : '';
  return `postgresql://${encodeURIComponent(env.DATABASE_USER)}:${encodeURIComponent(env.DATABASE_PASSWORD)}@${env.DATABASE_HOST}:${env.DATABASE_PORT}/${env.DATABASE_NAME}${ssl}`;
}

export function resolveSynchronize(env: Env): boolean {
  if (env.TYPEORM_SYNC === 'true') return true;
  if (env.TYPEORM_SYNC === 'false') return false;
  return env.NODE_ENV !== 'production';
}

/** OpenRouter retired many `:free` slugs; prefer the paid/base slug. */
function normalizeOpenRouterModel(slug: string): string {
  return slug.trim().replace(/:free$/i, '');
}

export function cascadeFromEnv(
  csv: string | undefined,
  defaults: readonly string[],
): string[] {
  const parsed = (csv ?? '')
    .split(',')
    .map((s) => normalizeOpenRouterModel(s))
    .filter(Boolean);
  return parsed.length ? parsed : defaults.map((s) => normalizeOpenRouterModel(s));
}

export function buildChatModelChain(env: Env, explicit?: string): string[] {
  if (explicit?.trim()) return [normalizeOpenRouterModel(explicit)];
  const cascade = cascadeFromEnv(env.OPENROUTER_CHAT_MODELS, DEFAULT_FREE_CHAT_MODELS);
  const primary = env.OPENROUTER_CHAT_MODEL?.trim();
  if (!primary) return cascade;
  return [...new Set([...cascade, normalizeOpenRouterModel(primary)])];
}

export function parseRedisConnection(env: Env): {
  host: string;
  port: number;
  password?: string;
  url?: string;
} {
  if (env.REDIS_URL?.trim()) {
    return { host: env.REDIS_HOST, port: env.REDIS_PORT, url: env.REDIS_URL.trim() };
  }
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD || undefined,
  };
}
