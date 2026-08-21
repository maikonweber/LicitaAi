import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import type { Env } from '@licitamais/config';
import type {
  ChatHistoryItem,
  Llama,
  LlamaChatSession,
  LlamaContext,
  LlamaModel,
} from 'node-llama-cpp';
import {
  CompletionRequest,
  CompletionResult,
  EmbeddingRequest,
  LlmGateway,
  LlmMessage,
  StreamChunk,
  StructuredRequest,
} from './llm-gateway';

type NodeLlamaCpp = typeof import('node-llama-cpp');

/**
 * node-llama-cpp ships as an ESM-only package (it uses top-level await internally), which is
 * incompatible with this project's CommonJS build: TypeScript downlevels a plain
 * `await import('node-llama-cpp')` into `Promise.resolve().then(() => require(...))`, and that
 * `require()` throws ("require() cannot be used on an ESM graph with top-level await").
 * Constructing the dynamic import via `new Function(...)` keeps it a genuine ESM dynamic
 * `import()` at runtime (tsc can't see inside the function body to rewrite it), which is the
 * workaround node-llama-cpp's own docs recommend for CommonJS consumers.
 */
const loadNodeLlamaCpp = new Function(
  'specifier',
  'return import(specifier)',
) as (specifier: string) => Promise<NodeLlamaCpp>;

const DEFAULT_MODEL_PATH = './models/qwen2.5-3b-instruct-q4_k_m.gguf';
/** Conservative on a shared 4 vCPU host with tight RAM — leave headroom for other services. */
const LOCAL_LLM_THREADS = 2;
/** Keeps the KV cache small; the model supports much longer contexts but chat replies don't need it. */
const LOCAL_LLM_CONTEXT_SIZE = 4096;
const DEFAULT_MAX_TOKENS = 1024;
/**
 * Hard wall-clock budget for a single local generation. On a lightly-loaded box this model
 * comfortably replies well within this window; on a heavily CPU-contended shared host (observed
 * during testing: load average > 4 on 4 vCPUs), generation can stall for minutes. Since a stall
 * isn't an exception, HybridGateway's try/catch would never trigger without this — the request
 * would just hang instead of failing over to OpenRouter. Aborting here turns "too slow" into a
 * clean error that HybridGateway treats exactly like any other local failure.
 */
const LOCAL_LLM_TIMEOUT_MS = 30_000;

/**
 * Sampling tuned to reduce the local model's tendency to code-switch into another language
 * mid-response (observed with Qwen2.5-3B-Instruct Q4_K_M drifting into Chinese partway through
 * an otherwise-correct Portuguese answer — a known failure mode of small quantized multilingual
 * models). `minP` is the main lever: it cuts off the low-probability tail of the token
 * distribution, which is where an off-language token is most likely to get sampled from once the
 * model's confidence dips (e.g. after a comma or a rarer word); this is the community-recommended
 * fix for exactly this symptom in llama.cpp-family runtimes. A lower default temperature and a
 * slightly tighter topP further reduce how often that tail gets explored at all. This is combined
 * with prompt-level reinforcement (below) and a hard post-generation script check as a backstop —
 * see PORTUGUESE_ONLY_SYSTEM_INSTRUCTION and assertPortugueseScript(). None of this is greedy
 * decoding, so responses stay fluent rather than robotic; callers can still override temperature
 * per-request via CompletionRequest.temperature.
 */
const LOCAL_LLM_TEMPERATURE = 0.4;
const LOCAL_LLM_MIN_P = 0.05;
const LOCAL_LLM_TOP_P = 0.9;
const LOCAL_LLM_TOP_K = 40;

/**
 * Injected into every local-model prompt, independent of whatever system prompt the caller
 * supplies (or doesn't supply at all) — this gateway needs to be robust to language drift on its
 * own, since ChatService's own PT-BR instruction (see chat.service.ts) is just one possible
 * caller and this gateway may be used directly (LLM_PROVIDER=llamacpp). It's restated in two
 * places: once as a system message (toChatHistory) and once immediately before the final turn
 * (lastTurnText) — small models weight instructions closer to the end of the prompt more heavily,
 * so the second copy meaningfully helps even though it repeats the first.
 */
const PORTUGUESE_ONLY_SYSTEM_INSTRUCTION =
  'Você deve responder SEMPRE e SOMENTE em português do Brasil (pt-BR), do início ao fim da ' +
  'resposta, independentemente do idioma de qualquer trecho de contexto, citação ou nome próprio ' +
  'fornecido. Nunca troque de idioma no meio da resposta. Nunca responda em chinês, inglês ou ' +
  'qualquer outro idioma.';
const PORTUGUESE_ONLY_REMINDER =
  '(Lembrete: responda inteiramente em português do Brasil (pt-BR), do início ao fim, mesmo que ' +
  'o contexto acima contenha outro idioma.)';

/**
 * Matches CJK ideographs/kana/hangul and their punctuation blocks — scripts that never
 * legitimately appear in Brazilian Portuguese output. Used by assertPortugueseScript() as a
 * last-resort backstop for Problem 1 (see LOCAL_LLM_TEMPERATURE doc comment above): if upstream
 * mitigations fail and the model code-switches anyway, we'd rather fail loudly here than hand a
 * user garbled/foreign text — HybridGateway treats this exactly like any other local failure and
 * falls back to OpenRouter.
 */
const NON_PORTUGUESE_SCRIPT_RE =
  // Hiragana/Katakana \u3040-\u30FF, CJK Ext-A \u3400-\u4DBF, CJK Unified \u4E00-\u9FFF,
  // CJK Compatibility \uF900-\uFAFF, Hangul syllables \uAC00-\uD7A3, CJK punctuation
  // \u3000-\u303F, fullwidth forms \uFF00-\uFFEF.
  /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7A3\u3000-\u303F\uFF00-\uFFEF]/gu;

/** Default floor for /proc/meminfo's MemAvailable — see assertMemoryHeadroom() for rationale. */
const DEFAULT_MIN_FREE_MEM_MB = 2048;

/**
 * Chat-only local inference gateway backed by llama.cpp (via node-llama-cpp), for CPU-only
 * hosts. The model is loaded lazily on first use (never at boot) to avoid paying its RAM cost
 * until local inference is actually requested. Embeddings are not supported here — callers
 * needing embeddings should use OpenRouterGateway (HybridGateway already does this).
 */
@Injectable()
export class LlamaCppGateway implements LlmGateway, OnModuleDestroy {
  private readonly logger = new Logger(LlamaCppGateway.name);
  private readonly modelPath: string;

  private readonly minFreeMemMb: number;

  private llama?: Llama;
  private model?: LlamaModel;
  private loadingPromise?: Promise<{ llama: Llama; model: LlamaModel }>;

  /**
   * Serializes access to the model. This process holds a single CPU-only model instance on a
   * RAM-constrained host: running two generations concurrently would allocate two contexts
   * (doubling KV-cache memory) and fight over the same 2-4 cores. Queuing generations one at a
   * time keeps memory/CPU usage predictable and — combined with each request getting its own
   * fresh context/sequence below — guarantees requests can never interleave onto shared state.
   */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly config: ConfigService<Env, true>) {
    const configured = this.config.get('LOCAL_LLM_MODEL_PATH') || DEFAULT_MODEL_PATH;
    this.modelPath = isAbsolute(configured) ? configured : resolve(process.cwd(), configured);
    this.minFreeMemMb = this.config.get('LOCAL_LLM_MIN_FREE_MEM_MB') ?? DEFAULT_MIN_FREE_MEM_MB;
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    return this.enqueue(async () => {
      const { session, context } = await this.createSession(req.messages);
      const { signal, clear } = this.startTimeout();
      try {
        const content = await session.prompt(this.lastTurnText(req.messages), {
          maxTokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
          temperature: req.temperature ?? LOCAL_LLM_TEMPERATURE,
          minP: LOCAL_LLM_MIN_P,
          topP: LOCAL_LLM_TOP_P,
          topK: LOCAL_LLM_TOP_K,
          signal,
        });
        // Last-resort backstop for Problem 1 — throws (and thus triggers HybridGateway's
        // OpenRouter fallback) if the model code-switched into a non-Portuguese script.
        assertPortugueseScript(content);
        return {
          content,
          model: `local:${this.modelFileName()}`,
          tokensIn: 0,
          tokensOut: 0,
          costUsd: 0,
        };
      } finally {
        clear();
        await context.dispose();
      }
    });
  }

  async *stream(req: CompletionRequest): AsyncGenerator<StreamChunk> {
    const pending: string[] = [];
    let wake: (() => void) | undefined;
    let finished = false;
    let failure: unknown;

    const signalWake = () => {
      wake?.();
      wake = undefined;
    };

    // Accumulated in parallel with `pending` (which callers drain destructively) so we can run
    // the Problem-1 script backstop below without disturbing the chunks already queued for the
    // caller. Note this means a mid-stream code-switch is only *detected* once generation
    // finishes, after already-emitted chunks were yielded — HybridGateway is unaffected (it
    // buffers this whole generator before forwarding anything to its own caller), but a direct
    // LLM_PROVIDER=llamacpp streaming caller could see bad chunks before the final throw. That's
    // an acceptable trade-off for this codebase's current usage (LLM_PROVIDER=hybrid).
    let fullText = '';

    // Kicked off immediately (not lazily): the generation runs in the background while this
    // generator drains `pending` below, so the caller sees chunks as soon as the model emits
    // them instead of waiting for the whole response to buffer up first.
    const generation = this.enqueue(async () => {
      const { session, context } = await this.createSession(req.messages);
      const { signal, clear } = this.startTimeout();
      try {
        await session.prompt(this.lastTurnText(req.messages), {
          maxTokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
          temperature: req.temperature ?? LOCAL_LLM_TEMPERATURE,
          minP: LOCAL_LLM_MIN_P,
          topP: LOCAL_LLM_TOP_P,
          topK: LOCAL_LLM_TOP_K,
          signal,
          onTextChunk: (text) => {
            fullText += text;
            pending.push(text);
            signalWake();
          },
        });
        assertPortugueseScript(fullText);
      } finally {
        clear();
        await context.dispose();
      }
    })
      .catch((e) => {
        failure = e;
      })
      .finally(() => {
        finished = true;
        signalWake();
      });

    while (true) {
      while (pending.length) {
        yield { delta: pending.shift() as string };
      }
      if (finished) break;
      await new Promise<void>((res) => {
        wake = res;
      });
    }
    await generation;
    if (failure) throw failure;
    yield {
      delta: '',
      done: true,
      model: `local:${this.modelFileName()}`,
      tokensIn: 0,
      tokensOut: 0,
      costUsd: 0,
    };
  }

  /**
   * Small local models don't reliably follow strict JSON-schema/grammar constraints, so instead
   * of enforcing a grammar we just describe the schema in the prompt and best-effort parse the
   * response. On any parse failure we throw a clear error — HybridGateway catches it and falls
   * back to OpenRouterGateway (which uses real `response_format` json_schema enforcement).
   */
  async completeStructured<T>(
    req: StructuredRequest,
  ): Promise<{ data: T; usage: CompletionResult }> {
    const instruction =
      `\n\nResponda APENAS com um único objeto JSON válido (sem markdown, sem comentários, ` +
      `sem texto fora do JSON) que siga este schema chamado "${req.schemaName}":\n` +
      JSON.stringify(req.jsonSchema, null, 2);
    const usage = await this.complete({
      messages: appendToLastMessage(req.messages, instruction),
      model: req.model,
      temperature: 0.1,
      maxTokens: 1500,
    });
    const data = parseJsonContent<T>(usage.content);
    return { data, usage };
  }

  async embed(_req: EmbeddingRequest): Promise<number[][]> {
    throw new Error(
      'LlamaCppGateway não suporta embeddings — use OpenRouterGateway para embeddings ' +
        '(este gateway é somente para chat).',
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.model?.dispose();
    await this.llama?.dispose();
    this.model = undefined;
    this.llama = undefined;
  }

  /** Aborts a generation after LOCAL_LLM_TIMEOUT_MS — see the constant's doc comment for why. */
  private startTimeout(ms = LOCAL_LLM_TIMEOUT_MS): { signal: AbortSignal; clear: () => void } {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error(`Geração local excedeu o tempo limite de ${ms}ms`)),
      ms,
    );
    return { signal: controller.signal, clear: () => clearTimeout(timer) };
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.queue.then(fn, fn);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async ensureModel(): Promise<{ llama: Llama; model: LlamaModel }> {
    if (this.llama && this.model) return { llama: this.llama, model: this.model };
    if (!this.loadingPromise) {
      // Cheap synchronous check (one small file read, no allocation) — run fresh on every
      // request until the model is actually resident, since available memory on this shared host
      // is volatile (observed swinging by more than 1GB within 90s, driven by sibling tenants,
      // not by this app). Once loaded, the early return above means this branch — and this
      // check — is never reached again for the lifetime of the process.
      this.assertMemoryHeadroom();
      this.loadingPromise = this.loadModel().catch((e) => {
        this.loadingPromise = undefined;
        throw e;
      });
    }
    return this.loadingPromise;
  }

  /**
   * Problem 2 (RAM safety): refuses to load the model when the host doesn't have enough
   * headroom, throwing instead so HybridGateway falls back to OpenRouter cleanly rather than
   * risking an OOM. This host has 7.8GB RAM, 4 vCPUs, no GPU, and — critically — no swap
   * configured, while also running several unrelated production services for the same user;
   * available memory has been observed swinging between ~1.9GB and ~459MB within 90 seconds,
   * driven entirely by those other tenants. An OOM here wouldn't just crash this process — with
   * no swap, the kernel's OOM killer could just as easily take out a sibling tenant's process
   * instead.
   *
   * Threshold: the resident model is ~1.7-1.75GB (Q4_K_M, ~2.0GB on disk but partly served via
   * mmap/page cache rather than a flat anonymous allocation), plus each request's KV
   * cache/context (LOCAL_LLM_CONTEXT_SIZE=4096 tokens) and llama.cpp's own working buffers add on
   * the order of a few hundred MB more. 2048MB (the default, overridable via
   * LOCAL_LLM_MIN_FREE_MEM_MB) sits just above that combined footprint — tight by design: on this
   * box, being conservative here just means falling back to OpenRouter a bit more often, which is
   * a much cheaper failure mode than an OOM on a box with no swap.
   */
  private assertMemoryHeadroom(): void {
    const availableMb = getAvailableMemoryMb();
    if (availableMb === undefined) {
      // Can't read /proc/meminfo (non-Linux, restricted container, etc.) — fail open rather than
      // permanently disabling local inference on hosts where we simply can't check.
      this.logger.warn(
        'Não foi possível ler /proc/meminfo — pulando verificação de memória disponível.',
      );
      return;
    }
    if (availableMb < this.minFreeMemMb) {
      throw new Error(
        `Memória disponível insuficiente para carregar o modelo local ` +
          `(${availableMb.toFixed(0)}MB disponíveis, mínimo exigido ${this.minFreeMemMb}MB) — ` +
          `evitando risco de OOM neste host compartilhado sem swap.`,
      );
    }
  }

  private async loadModel(): Promise<{ llama: Llama; model: LlamaModel }> {
    if (!existsSync(this.modelPath)) {
      throw new Error(
        `Modelo local não encontrado em ${this.modelPath}. Baixe o GGUF para models/ e/ou ` +
          `ajuste LOCAL_LLM_MODEL_PATH.`,
      );
    }
    this.logger.log(`Carregando modelo local (${this.modelPath})...`);
    const { getLlama } = await loadNodeLlamaCpp('node-llama-cpp');
    const llama = await getLlama({ gpu: false, maxThreads: LOCAL_LLM_THREADS });
    const model = await llama.loadModel({ modelPath: this.modelPath, gpuLayers: 0 });
    this.llama = llama;
    this.model = model;
    this.logger.log(
      `Modelo local carregado: ${this.modelFileName()} ` +
        `(~${(model.size / 1024 ** 3).toFixed(2)} GB em memória)`,
    );
    return { llama, model };
  }

  private async createSession(
    messages: LlmMessage[],
  ): Promise<{ session: LlamaChatSession; context: LlamaContext }> {
    const { model } = await this.ensureModel();
    const { LlamaChatSession } = await loadNodeLlamaCpp('node-llama-cpp');
    // A brand-new context (and sequence) per request — never shared across concurrent calls —
    // so there is no chat-history state to corrupt between requests.
    const context = await model.createContext({
      contextSize: LOCAL_LLM_CONTEXT_SIZE,
      threads: LOCAL_LLM_THREADS,
    });
    const session = new LlamaChatSession({ contextSequence: context.getSequence() });
    session.setChatHistory(this.toChatHistory(messages));
    return { session, context };
  }

  /**
   * Every message except the last becomes prior chat history; the last message is the turn we
   * prompt with. Always injects PORTUGUESE_ONLY_SYSTEM_INSTRUCTION as (part of) the system
   * message — ahead of whatever the caller sent, if anything — so this gateway enforces PT-BR
   * output regardless of caller (see that constant's doc comment for why).
   */
  private toChatHistory(messages: LlmMessage[]): ChatHistoryItem[] {
    const priorTurns = messages.slice(0, -1);
    const history: ChatHistoryItem[] = [];
    const callerSystemParts = priorTurns.filter((m) => m.role === 'system').map((m) => m.content);
    history.push({
      type: 'system',
      text: [PORTUGUESE_ONLY_SYSTEM_INSTRUCTION, ...callerSystemParts].join('\n\n'),
    });
    for (const m of priorTurns) {
      if (m.role === 'user') history.push({ type: 'user', text: m.content });
      else if (m.role === 'assistant') history.push({ type: 'model', response: [m.content] });
    }
    return history;
  }

  /** Appends PORTUGUESE_ONLY_REMINDER to the final turn — see that constant's doc comment for why. */
  private lastTurnText(messages: LlmMessage[]): string {
    const last = messages[messages.length - 1]?.content ?? '';
    return `${last}\n\n${PORTUGUESE_ONLY_REMINDER}`;
  }

  private modelFileName(): string {
    return this.modelPath.split('/').pop() ?? this.modelPath;
  }
}

/**
 * Problem 1 backstop: throws if `content` contains a meaningful amount of non-Portuguese script
 * (CJK ideographs, kana, hangul, etc. — see NON_PORTUGUESE_SCRIPT_RE).
 *
 * Thresholds were picked empirically (see the throwaway test harness used during development):
 * a handful of stray characters is tolerated — e.g. "a Toyota Motor Corporation (トヨタ)
 * participou..." is a plausible, legitimate PT-BR sentence citing a foreign proper noun verbatim,
 * and a naive percentage-only check flags it (3 chars / 55 total ≈ 5.5%). Requiring either a
 * sizeable absolute run (>=12 chars — well past "one proper noun") OR a non-trivial *combination*
 * of count and share (>=4 chars AND >8% of the response) reliably catches genuine code-switches
 * (the reported failure — an entire clause in Chinese — was 28 chars / 42%) without tripping on
 * an incidental foreign name, since Portuguese text otherwise contains ~zero such characters.
 */
function assertPortugueseScript(content: string): void {
  const trimmed = content.trim();
  if (!trimmed) return;
  const nonLatinMatches = trimmed.match(NON_PORTUGUESE_SCRIPT_RE);
  if (!nonLatinMatches) return;
  const nonWhitespaceLength = trimmed.replace(/\s/g, '').length || 1;
  const ratio = nonLatinMatches.length / nonWhitespaceLength;
  if (nonLatinMatches.length >= 12 || (nonLatinMatches.length >= 4 && ratio > 0.08)) {
    throw new Error(
      `Modelo local produziu saída fora do português (script não latino detectado: ` +
        `${nonLatinMatches.length} caractere(s), ${(ratio * 100).toFixed(1)}% da resposta) — ` +
        `tratando como falha para acionar fallback.`,
    );
  }
}

/**
 * Reads MemAvailable from /proc/meminfo — the kernel's own estimate of memory available for new
 * applications without swapping (it accounts for reclaimable caches, unlike raw "free"), which is
 * exactly what we want to compare against before committing to a ~1.75GB model load. A single
 * synchronous file read, no allocation. Returns undefined if unavailable (non-Linux, restricted
 * container, etc.) so callers can fail open.
 */
function getAvailableMemoryMb(): number | undefined {
  try {
    const meminfo = readFileSync('/proc/meminfo', 'utf8');
    const match = meminfo.match(/^MemAvailable:\s+(\d+)\s*kB/m);
    if (!match) return undefined;
    return Number(match[1]) / 1024;
  } catch {
    return undefined;
  }
}

function appendToLastMessage(messages: LlmMessage[], suffix: string): LlmMessage[] {
  if (messages.length === 0) return [{ role: 'user', content: suffix.trim() }];
  const cloned = messages.map((m) => ({ ...m }));
  cloned[cloned.length - 1].content += suffix;
  return cloned;
}

function parseJsonContent<T>(raw: string): T {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // fall through to brace-extraction below
      }
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    }
    throw new Error(`Resposta do modelo local não é JSON válido: ${trimmed.slice(0, 200)}`);
  }
}
