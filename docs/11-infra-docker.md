# 11 — Infraestrutura (Docker Compose & Kubernetes)

## 11.1 Docker Compose (desenvolvimento)

Exemplo de `docker/docker-compose.yml` para subir o ambiente local completo.

```yaml
version: "3.9"

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: licitamais
      POSTGRES_USER: licita
      POSTGRES_PASSWORD: licita
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U licita"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]
    ports: ["6379:6379"]
    volumes: ["redisdata:/data"]

  qdrant:
    image: qdrant/qdrant:latest
    ports: ["6333:6333", "6334:6334"]
    volumes: ["qdrantdata:/qdrant/storage"]

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minio
      MINIO_ROOT_PASSWORD: minio12345
    ports: ["9000:9000", "9001:9001"]
    volumes: ["miniodata:/data"]

  mailhog:
    image: mailhog/mailhog
    ports: ["1025:1025", "8025:8025"]

  api:
    build: { context: .., dockerfile: docker/Dockerfile, target: api }
    env_file: [../.env]
    depends_on: [postgres, redis, qdrant, minio]
    ports: ["3000:3000"]

  worker:
    build: { context: .., dockerfile: docker/Dockerfile, target: worker }
    env_file: [../.env]
    depends_on: [postgres, redis, qdrant, minio]

  scheduler:
    build: { context: .., dockerfile: docker/Dockerfile, target: scheduler }
    env_file: [../.env]
    depends_on: [redis]

  # Observabilidade (opcional em dev)
  prometheus:
    image: prom/prometheus
    ports: ["9090:9090"]
    volumes: ["./prometheus.yml:/etc/prometheus/prometheus.yml"]
  grafana:
    image: grafana/grafana
    ports: ["3001:3000"]
  loki:
    image: grafana/loki
    ports: ["3100:3100"]

volumes:
  pgdata: {}
  redisdata: {}
  qdrantdata: {}
  miniodata: {}
```

### `.env.example` (resumo)

```bash
# App
NODE_ENV=development
PORT=3000

# Postgres
DATABASE_URL=postgresql://licita:licita@postgres:5432/licitamais

# Redis / BullMQ
REDIS_URL=redis://redis:6379

# Qdrant
QDRANT_URL=http://qdrant:6333

# MinIO (S3)
S3_ENDPOINT=http://minio:9000
S3_ACCESS_KEY=minio
S3_SECRET_KEY=minio12345
S3_BUCKET=licitamais

# Auth
JWT_PRIVATE_KEY_PATH=./keys/jwt.private.pem
JWT_PUBLIC_KEY_PATH=./keys/jwt.public.pem
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d

# OpenRouter
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL_SUMMARY=anthropic/claude-sonnet
OPENROUTER_MODEL_CLASSIFY=openai/gpt-mini
OPENROUTER_MODEL_EMBED=...

# PNCP
PNCP_BASE_URL=https://pncp.gov.br/api/consulta

# Billing
STRIPE_SECRET_KEY=sk_test_...
MERCADOPAGO_ACCESS_TOKEN=...
ASAAS_API_KEY=...
```

---

## 11.2 Dockerfile multi-stage (resumo)

```dockerfile
# base
FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci

# build
FROM base AS build
COPY . .
RUN npm run build

# api
FROM node:22-alpine AS api
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=base /app/node_modules ./node_modules
CMD ["node", "dist/apps/api/main.js"]

# worker
FROM node:22-alpine AS worker
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=base /app/node_modules ./node_modules
CMD ["node", "dist/apps/worker/main.js"]

# scheduler
FROM node:22-alpine AS scheduler
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=base /app/node_modules ./node_modules
CMD ["node", "dist/apps/scheduler/main.js"]
```

---

## 11.3 Kubernetes (produção)

- **Deployments**: `api` (HPA por CPU/RPS), `worker` (KEDA por profundidade de fila Redis), `scheduler` (1 réplica + leader election).
- **StatefulSets/Operators**: Postgres (operator + réplicas), Redis (sentinel/cluster), Qdrant (cluster), MinIO (distribuído) — ou serviços gerenciados equivalentes.
- **Ingress** + TLS (cert-manager) + WAF.
- **Config/Secrets**: ConfigMaps + External Secrets (KMS).
- **OTel Collector** como DaemonSet → Prometheus/Loki/Tempo.

```mermaid
flowchart TD
    ING[Ingress + TLS/WAF] --> APISVC[Service api]
    APISVC --> APIPODS[api pods - HPA]
    KEDA[KEDA ScaledObject] --> WPODS[worker pods]
    REDIS[(Redis)] -. depth .- KEDA
    SCHED[scheduler - leader election]
    APIPODS --> PGB[PgBouncer] --> PG[(Postgres primary + replicas)]
    APIPODS --> QD[(Qdrant)]
    APIPODS --> S3[(MinIO/S3)]
    WPODS --> PG & QD & S3 & REDIS
```

### Blue/Green
- Dois ReplicaSets (`blue`/`green`); o `Service` aponta para o ativo.
- Deploy sobe o inativo, roda smoke/health, e troca o seletor. Rollback = trocar de volta.

---

## 11.4 Comandos úteis (dev)

```bash
# subir tudo
docker compose -f docker/docker-compose.yml up -d

# migrations
npm run migration:run

# seed (planos, super admin)
npm run seed

# logs do worker
docker compose logs -f worker
```
