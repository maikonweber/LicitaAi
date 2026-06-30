# 10 — Banco Vetorial (Qdrant) & IA (OpenRouter)

---

# Parte A — Qdrant (Banco Vetorial)

## 10.1 Estratégia de Collections

**Decisão: collection compartilhada por ambiente, isolada por `payload.tenant_id`** (com filtro obrigatório em toda query), e collection **dedicada** para tenants Enterprise isolados.

| Opção | Quando usar | Trade-off |
|---|---|---|
| Collection compartilhada + filtro `tenant_id` | FREE..BUSINESS (maioria) | Densidade alta; exige filtro obrigatório (defense in depth) |
| Collection por tenant | Enterprise isolado / grandes volumes | Isolamento físico; mais overhead operacional |

> Em escala, usa-se **multitenancy nativa do Qdrant**: índice de payload em `tenant_id` com `is_tenant=true`, que otimiza a segmentação física dos vetores por tenant dentro da mesma collection.

## 10.2 Definição da Collection

```jsonc
// PUT /collections/documents
{
  "vectors": {
    "dense": { "size": 1024, "distance": "Cosine" }   // embeddings densos
  },
  "sparse_vectors": {
    "bm25": {}                                          // termos esparsos (hybrid)
  },
  "optimizers_config": { "default_segment_number": 4 },
  "hnsw_config": { "m": 16, "ef_construct": 128 },
  "quantization_config": { "scalar": { "type": "int8", "always_ram": true } }
}
```

## 10.3 Metadata (payload) por ponto

```jsonc
{
  "id": "uuid-do-ponto",
  "vector": { "dense": [/* 1024 floats */], "bm25": { /* sparse */ } },
  "payload": {
    "tenant_id": "uuid",         // FILTRO OBRIGATÓRIO + index is_tenant
    "document_id": "uuid",
    "licitacao_id": "uuid",
    "page": 12,
    "chunk_index": 34,
    "section": "habilitacao",
    "content": "trecho do edital...",   // para reranking/citação
    "created_at": "2026-06-30T..."
  }
}
```

### Índices de payload
```jsonc
// PUT /collections/documents/index
{ "field_name": "tenant_id",   "field_schema": { "type": "keyword", "is_tenant": true } }
{ "field_name": "licitacao_id","field_schema": "keyword" }
{ "field_name": "document_id", "field_schema": "keyword" }
{ "field_name": "section",     "field_schema": "keyword" }
```

## 10.4 Estratégias de Busca

### Busca densa (semântica)
```jsonc
// POST /collections/documents/points/query
{
  "query": [/* embedding da pergunta */],
  "using": "dense",
  "filter": { "must": [
    { "key": "tenant_id",    "match": { "value": "<tenant>" } },
    { "key": "licitacao_id", "match": { "value": "<licitacao>" } }
  ]},
  "limit": 8,
  "with_payload": true
}
```

### Hybrid Search (denso + esparso/BM25) com fusão RRF
```jsonc
{
  "prefetch": [
    { "query": [/* dense */], "using": "dense", "limit": 30 },
    { "query": { "indices": [...], "values": [...] }, "using": "bm25", "limit": 30 }
  ],
  "query": { "fusion": "rrf" },
  "filter": { "must": [ { "key": "tenant_id", "match": { "value": "<tenant>" } } ] },
  "limit": 8,
  "with_payload": true
}
```

```mermaid
flowchart LR
    Q[Pergunta] --> E[Embedding denso]
    Q --> S[Tokenização BM25 esparsa]
    E --> D[Busca densa topK]
    S --> B[Busca esparsa topK]
    D --> F[Fusão RRF]
    B --> F
    F --> RR[Reranking opcional cross-encoder]
    RR --> CTX[Contexto p/ LLM]
```

- **Reranking** (opcional, V2): cross-encoder via OpenRouter sobre top-N para precisão.
- **Filtro obrigatório** por `tenant_id` em 100% das queries (enforçado na camada de aplicação).

---

# Parte B — OpenRouter (IA)

## 10.5 Gateway Único de LLM

Toda IA passa por um `LlmGateway` (port) implementado sobre OpenRouter — centraliza modelos, fallback, custo e observabilidade.

```typescript
export interface LlmGateway {
  complete(req: CompletionRequest): Promise<CompletionResult>;   // chat/resumo
  completeStructured<T>(req: StructuredRequest<T>): Promise<T>;   // JSON schema
  embed(req: EmbeddingRequest): Promise<number[][]>;             // embeddings
}
```

## 10.6 Modelos e Roteamento por Tarefa

| Tarefa | Modelo primário | Fallback 1 | Fallback 2 | Critério |
|---|---|---|---|---|
| Resumo executivo / risco | Claude (Sonnet) | GPT (4-class) | Gemini (Pro) | Qualidade + custo |
| Classificação | GPT (mini) | Gemini (Flash) | Claude (Haiku) | Barato/rápido |
| Chat RAG | Claude (Sonnet) | GPT | Gemini | Qualidade + contexto longo |
| Embeddings | modelo de embeddings (1024d) | alternativo | — | Consistência dimensional |

> Os slugs concretos de modelos ficam em **config por ambiente** (não hardcoded), permitindo trocar sem deploy.

## 10.7 Fallback, Retry e Resiliência

```mermaid
flowchart TD
    R[Requisição IA] --> P[Modelo primário]
    P -->|ok| OUT[Resposta]
    P -->|erro/timeout/429| RT{Retry < N?}
    RT -->|sim| P
    RT -->|não| F1[Fallback 1]
    F1 -->|ok| OUT
    F1 -->|falha| F2[Fallback 2]
    F2 -->|ok| OUT
    F2 -->|falha| ERR[Erro tratado + circuit breaker]
```

- **Retry** com backoff para 429/5xx; **timeout** por tarefa.
- **Fallback** automático entre provedores (OpenRouter facilita via lista de modelos).
- **Circuit breaker** por modelo/provedor.
- **Idempotência/cache** por hash do prompt+conteúdo (evita custo repetido).

## 10.8 Controle de Custos e Tokens

| Mecanismo | Descrição |
|---|---|
| Orçamento por tenant/plano | Limite mensal de tokens (`QuotaGuard`); bloqueio/aviso ao atingir |
| Registro por chamada | `ai_usage` grava modelo, tokens_in/out, custo_usd, feature |
| Truncamento de contexto | Janela de retrieval enxuta (top-K) + resumo de histórico no chat |
| Cache de resultados | Resumos/classificações por `content_hash` |
| Seleção econômica | Tarefas simples → modelos baratos; críticas → modelos premium |
| Alertas de custo | Métrica Prometheus + alerta de anomalia de custo por tenant |

## 10.9 Saída Estruturada (JSON Schema)

Resumo/classificação/risco usam **structured output** validado:

```typescript
const ResumoSchema = z.object({
  objeto: z.string(),
  prazos: z.object({ abertura: z.string().optional(), entrega: z.string().optional() }),
  valor: z.object({ estimado: z.number().optional(), moeda: z.string().default('BRL') }),
  exigencias: z.array(z.string()),
  pontosCriticos: z.array(z.string()),
  checklist: z.array(z.object({ item: z.string(), obrigatorio: z.boolean() })),
  categorias: z.array(z.enum(['Tecnologia','Saúde','Educação','Construção','Segurança','Serviços'])),
  risco: z.enum(['BAIXO','MEDIO','ALTO']),
  riscoJustificativa: z.string(),
});
```

- Validação + **auto-reparo**: se o JSON falhar no schema, reenvia com instrução de correção (ou usa fallback).
- Prompts versionados (`prompt_templates`) por tarefa, com `system` + few-shots.

## 10.10 Guardrails (anti-alucinação)
- Chat responde **apenas** com base no contexto recuperado; cita página/trecho.
- Quando não há evidência suficiente, o modelo declara incerteza.
- PII/segredos não são enviados além do necessário; logs de prompt redigidos.
