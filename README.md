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

## Próximos passos (roadmap de implementação)

- [ ] Módulo RAG completo (OCR → chunk → Qdrant)
- [ ] Integração OpenRouter (resumo, classificação, chat)
- [ ] Refresh token rotation com Redis
- [ ] Billing Stripe
- [ ] RLS PostgreSQL por tenant
- [ ] Testes com Testcontainers
