# 05 — Requisitos Não Funcionais (NFRs)

## 5.1 Performance

| Operação | Alvo (p95) | Estratégia |
|---|---|---|
| API REST (CRUD/queries) | **< 300ms** | Índices adequados, read models, cache Redis, paginação keyset |
| Dashboard | **< 2s** | KPIs pré-agregados (projeções de eventos), cache por tenant |
| Pesquisa (full-text/semântica) | **< 1s** | `tsvector`+GIN, Qdrant HNSW, top-K limitado |
| Resposta de Chat IA | < 5s (streaming) | Streaming token-a-token, retrieval enxuto, modelo adequado |

Princípios: tudo I/O-bound assíncrono; trabalho pesado fora do request (workers); `p99` monitorado, não só média.

---

## 5.2 Escalabilidade

Metas: **10.000 tenants**, **500.000 usuários**, **milhões de licitações**.

- **Stateless API**: escala horizontal atrás de load balancer (réplicas K8s + HPA por CPU/RPS).
- **Workers independentes**: escalam por profundidade de fila (KEDA scaler no BullMQ/Redis).
- **PostgreSQL**: particionamento por data/`tenant` (ver doc 06), réplicas de leitura para queries de dashboard, PgBouncer (pooling).
- **Redis**: cluster/sentinel; separar instância de cache da de filas em escala.
- **Qdrant**: sharding + réplicas; quantização para reduzir memória.
- **Backpressure**: rate limit de sync para não exceder PNCP; filas absorvem picos.

```mermaid
flowchart TD
    LB[Load Balancer] --> API1[API pod] & API2[API pod] & API3[API pod]
    API1 & API2 & API3 --> PB[PgBouncer] --> PGW[(PG Primary)]
    PGW --> PGR1[(Read Replica)] & PGR2[(Read Replica)]
    KEDA[KEDA] -->|escala por fila| WPOOL[Workers]
```

---

## 5.3 Segurança

- **JWT** RS256 (access curto) + **Refresh Token Rotation** com detecção de reuso (token family).
- **Rate Limiting** global e por tenant/usuário (`@nestjs/throttler` + Redis).
- **OWASP Top 10**: validação de input (class-validator/Zod), prevenção de SQLi (queries parametrizadas/ORM), XSS (sanitização + CSP), CSRF (SameSite + token), SSRF (allowlist no wrapper PNCP), controle de acesso (RBAC + RLS), deps auditadas (`npm audit`/Snyk).
- **CSP** restritiva, **CORS** com allowlist de origens, headers via Helmet.
- **Secrets** em vault (não em env de imagem); rotação periódica.
- **Senhas** com Argon2id; MFA TOTP.
- **Auditoria** imutável (`audit_log`) de ações sensíveis.

### LGPD (obrigatório)
- Mapeamento de dados pessoais + base legal por finalidade.
- Direitos do titular: acesso, correção, portabilidade, **eliminação** (purge job por tenant/usuário).
- Retenção configurável + anonimização de dados expirados.
- DPA com subprocessadores (OpenRouter, gateways, cloud); registro de tratamento (ROPA).
- Consentimento e trilha de auditoria; criptografia em repouso e trânsito.

---

## 5.4 Observabilidade

| Pilar | Ferramenta | Uso |
|---|---|---|
| Tracing | **OpenTelemetry** | Spans correlacionados API↔workers↔PNCP↔OpenRouter; `trace_id` em logs |
| Métricas | **Prometheus** | RED/USE: latência, throughput, erros, fila depth, custo IA, hit de cache |
| Dashboards | **Grafana** | Painéis por serviço, por tenant, SLOs/error budget |
| Logs | **Loki** | Logs estruturados JSON com `tenant_id`, `trace_id`, `user_id` |
| Health | **Health Checks** | `/health/live`, `/health/ready` (DB, Redis, Qdrant, MinIO, PNCP) |
| Alerting | Alertmanager | SLO burn-rate, DLQ crescente, circuit breaker aberto, custo IA anômalo |

Métricas de negócio também expostas: alertas/min, editais sincronizados, custo IA por tenant.

---

## 5.5 Confiabilidade / Resiliência

- **Idempotência** em sync e webhooks (chaves naturais + dedup).
- **Outbox Pattern** para não perder eventos (ver doc 07).
- **Circuit Breaker + Retry + Timeout** em toda dependência externa.
- **DLQ** + replays manuais.
- **Backups**: Postgres PITR diário + WAL; MinIO versionamento; testes de restore.
- **SLO** alvo: 99,9% disponibilidade da API (Enterprise via SLA contratual).

---

## 5.6 Infraestrutura

### Desenvolvimento — Docker Compose
Sobe: `postgres`, `redis`, `qdrant`, `minio`, `api`, `worker`, `scheduler` (+ `mailhog`, `prometheus`, `grafana`, `loki` opcionais). Ver doc-base de exemplo no README de infra.

### Produção — Kubernetes
- Deployments separados: `api`, `worker`, `scheduler`; **HPA** (api por RPS/CPU) e **KEDA** (workers por fila).
- **Horizontal scaling** stateless; PodDisruptionBudgets; resource requests/limits.
- **Ingress** + TLS (cert-manager), WAF.
- **Secrets** via Sealed Secrets/External Secrets (KMS).
- **Observabilidade** via OTel Collector → Prometheus/Loki/Tempo.

### CI/CD — GitHub Actions
```mermaid
flowchart LR
    PR[Pull Request] --> L[Lint + Typecheck]
    L --> T[Unit + Integration tests]
    T --> SEC[SAST + npm audit]
    SEC --> B[Build + Push imagem]
    B --> STG[Deploy Staging]
    STG --> E2E[Testes E2E]
    E2E --> BG[Blue/Green Prod]
    BG --> SM[Smoke tests + health]
    SM -->|falha| RB[Rollback automático]
```

- **Blue/Green Deployment**: tráfego só migra após health/smoke OK; rollback instantâneo trocando o seletor de serviço.
- **Migrations** versionadas (executadas em job pré-deploy, compatíveis com versão anterior — expand/contract).
