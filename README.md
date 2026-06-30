# LicitaMais AI

Plataforma SaaS B2B de Inteligência Artificial para monitoramento e análise de licitações públicas brasileiras (PNCP).

## Stack

- **NestJS 11** (monorepo: API + Worker + Scheduler)
- **PostgreSQL 16** · **Redis 7** · **BullMQ**
- **Qdrant** · **MinIO** · **OpenRouter** (próximas iterações)

## Estrutura

```
apps/
  api/          # REST API + Swagger
  worker/       # Processadores BullMQ (sync PNCP, RAG, IA)
  scheduler/    # Jobs repetíveis
libs/
  shared-kernel/  # DDD base (Entity, DomainEvent, Roles)
  config/         # Env validado com Zod
  database/       # TypeORM entities + migrations
  storage/        # MinIO/S3 (upload/download)
  rag-core/       # Chunking, BM25, Qdrant hybrid, RagIndexer
  llm/            # OpenRouter gateway (embed, chat, structured)
docs/           # Documentação técnica completa
docker/         # Docker Compose + Dockerfile
```

## Início rápido

### 1. Infraestrutura

```bash
docker compose -f docker/docker-compose.yml up -d
```

### 2. Configuração

```bash
cp .env.example .env
# Edite JWT_SECRET (mín. 16 caracteres)
```

### 3. Dependências e build

```bash
npm install
npm run build
```

### 4. Seed (planos)

```bash
npm run seed
```

### 5. Executar

```bash
# Terminal 1 — API
npm run start:dev

# Terminal 2 — Worker
npm run start:worker

# Terminal 3 — Scheduler
npm run start:scheduler
```

- API: http://localhost:3000/v1
- Swagger: http://localhost:3000/docs
- Health: http://localhost:3000/health/live

### Testar cadastro

```bash
curl -X POST http://localhost:3000/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"teste@empresa.com","password":"senha1234","name":"Teste","orgName":"Empresa Teste"}'
```

### Refresh / logout

```bash
# Renovar tokens (rotação — o refresh antigo é invalidado)
curl -X POST http://localhost:3000/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"<refresh_token>"}'

# Revogar família de refresh tokens
curl -X POST http://localhost:3000/v1/auth/logout \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"<refresh_token>"}'
```

## Documentação

Ver [docs/README.md](./docs/README.md) para PRD, arquitetura C4, multi-tenant, módulos e API.

## Scripts

| Script | Descrição |
|---|---|
| `npm run start:dev` | API em modo watch |
| `npm run start:worker` | Worker BullMQ |
| `npm run start:scheduler` | Scheduler |
| `npm run build` | Build de todos os apps |
| `npm run seed` | Seed de planos |
| `npm run migration:run` | Rodar migrations |

## Endpoints de IA / RAG / Chat

| Método | Rota | Descrição |
|---|---|---|
| POST | `/v1/ai/licitacoes/:id/resumo` | Resumo executivo + classificação + risco (structured output) |
| POST | `/v1/documents/upload` | Upload PDF → MinIO → fila RAG (worker extrai texto) |
| POST | `/v1/documents/ingest-text` | Ingerir e indexar texto (síncrono) |
| POST | `/v1/documents/:id/reindex` | Reindexar documento |
| GET | `/v1/documents/:id/status` | Status de indexação |
| GET | `/v1/documents/search` | **Busca híbrida** (denso + BM25, fusão RRF) |
| POST | `/v1/chat/sessions` | Criar sessão de chat |
| POST | `/v1/chat/sessions/:id/messages` | Perguntar (RAG + LLM com citações) |
| GET | `/v1/chat/sessions/:id/messages` | Histórico |
| GET | `/v1/dashboard/kpis` | KPIs do tenant |
| GET | `/v1/billing/plans` | Planos disponíveis (público) |
| GET | `/v1/billing/subscription` | Assinatura + limites |
| POST | `/v1/billing/subscribe` | Checkout Stripe |
| POST | `/v1/billing/cancel` | Cancelar (fim do período) |
| GET | `/v1/billing/invoices` | Faturas |
| POST | `/v1/billing/webhooks/stripe` | Webhook Stripe |

> A IA usa **OpenRouter** com fallback entre modelos (Claude → GPT → Gemini). Sem `OPENROUTER_API_KEY` configurada, o gateway retorna respostas/embeddings simulados para permitir desenvolvimento local. O RAG requer **Qdrant** ativo (Docker Compose).

## Configurar Stripe

1. Crie produtos/preços no [Stripe Dashboard](https://dashboard.stripe.com) para STARTER, PRO e BUSINESS.
2. Configure no `.env`:
   ```bash
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   STRIPE_PRICE_STARTER=price_...
   STRIPE_PRICE_PRO=price_...
   STRIPE_PRICE_BUSINESS=price_...
   STRIPE_SUCCESS_URL=http://localhost:3001/billing/success
   STRIPE_CANCEL_URL=http://localhost:3001/billing/cancel
   ```
3. Webhook local: `stripe listen --forward-to localhost:3000/v1/billing/webhooks/stripe`
4. Eventos necessários: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`

## Próximos passos (roadmap de implementação)

- [x] Integração OpenRouter (resumo, classificação, risco)
- [x] Módulo RAG (chunk → embeddings → Qdrant → retrieval)
- [x] Chat IA com citações
- [x] Dashboard de KPIs
- [x] Pipeline OCR/extração PDF no worker (MinIO → pdf-parse → fila RAG)
- [x] Hybrid search (denso + BM25 com fusão RRF no Qdrant)
- [x] OCR dedicado para PDFs escaneados (Tesseract — fallback quando pdf-parse extrai < 40 chars)
- [x] Refresh token rotation com Redis (detecção de reuso, famílias)
- [x] Billing Stripe (checkout, webhooks, faturas, quotas)
- [ ] Mercado Pago + Asaas (V2)
- [ ] RLS PostgreSQL por tenant
- [ ] Testes com Testcontainers
