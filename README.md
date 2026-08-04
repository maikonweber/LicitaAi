# LicitaMais AI

**Versão:** [1.0.0](./CHANGELOG.md) · Plataforma SaaS B2B de Inteligência Artificial para monitoramento e análise de licitações públicas brasileiras (PNCP).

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
  web/          # Frontend Next.js (porta 3001)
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
# Só Postgres, Redis, Qdrant, MinIO e Mailhog
docker compose -f docker/docker-compose.yml up -d

# Stack completa (API + Worker + Scheduler + Frontend Next.js)
docker compose -f docker/docker-compose.yml --profile app up -d --build
```

- Infra: Postgres `5432`, Redis `6379`, Qdrant `6333`, MinIO `9000`/`9001`, Mailhog `8025`
- Com `--profile app`: API `3000`, Web `3001`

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

Rebuild + restart local (API `:3050` + Web `:3001`):

```bash
./ops/rebuild.sh          # ou: npm run rebuild
./ops/rebuild.sh status
```

Ver [docs/12-rebuild-ops.md](./docs/12-rebuild-ops.md) e [docs/specs/rebuild.md](./docs/specs/rebuild.md).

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
| `npm run dev:web` | Frontend Next.js (porta 3001) |
| `npm run build:web` | Build do frontend |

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
| POST | `/v1/chat/sessions/:id/messages/stream` | Perguntar com **SSE streaming** (`event: token|citations|done`) |
| GET | `/v1/chat/sessions/:id/messages` | Histórico |
| GET | `/v1/dashboard/kpis` | KPIs do tenant |
| GET | `/v1/billing/plans` | Planos disponíveis (público) |
| GET | `/v1/billing/subscription` | Assinatura + limites |
| POST | `/v1/billing/subscribe` | Checkout Stripe |
| POST | `/v1/billing/cancel` | Cancelar (fim do período) |
| GET | `/v1/billing/invoices` | Faturas |
| POST | `/v1/billing/webhooks/stripe` | Webhook Stripe |

## Auth, licitações, alertas e filtros

| Método | Rota | Descrição |
|---|---|---|
| POST | `/v1/auth/verify-email` | Confirmar e-mail após cadastro |
| POST | `/v1/auth/resend-verification` | Reenviar e-mail de verificação |
| POST | `/v1/auth/forgot-password` | Solicitar reset de senha |
| POST | `/v1/auth/reset-password` | Redefinir senha com token |
| POST | `/v1/auth/mfa/verify` | Concluir login com código TOTP |
| POST | `/v1/auth/mfa/enable` | Iniciar MFA (retorna secret + otpauth URL) |
| POST | `/v1/auth/mfa/confirm` | Ativar MFA |
| POST | `/v1/auth/mfa/disable` | Desativar MFA |
| GET | `/v1/licitacoes/search` | Busca semântica (Qdrant collection `licitacoes`) |
| GET | `/v1/favorites` | Listar favoritos do usuário |
| DELETE | `/v1/licitacoes/:id/favorite` | Desfavoritar |
| PATCH | `/v1/alerts/:id` | Editar regra de alerta |
| DELETE | `/v1/alerts/:id` | Excluir (desativar) alerta |
| GET/POST/PATCH/DELETE | `/v1/filters` | CRUD de filtros salvos |

> Após `register`, um e-mail de verificação é enviado (SMTP/Mailhog). Login com senha exige `emailVerifiedAt`. Em dev, se o SMTP falhar, o link aparece nos logs da API.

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
- [x] Verificação de e-mail, reset de senha e MFA (TOTP)
- [x] Favoritos (listar/desfavoritar), busca semântica de licitações, filtros salvos
- [x] Chat SSE streaming
- [ ] Mercado Pago + Asaas (V2)
- [ ] RLS PostgreSQL por tenant
- [ ] Testes com Testcontainers
