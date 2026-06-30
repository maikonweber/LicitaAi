# 02 — Arquitetura Geral (C4 Model)

A arquitetura segue o **C4 Model** (Context → Container → Component → Code) e princípios de **Event-Driven Architecture**, **Clean Architecture** e **DDD**. O backend é um monólito modular NestJS preparado para extração de microsserviços (módulos com baixo acoplamento via eventos).

---

## 2.1 Nível 1 — System Context Diagram

```mermaid
C4Context
    title Context Diagram - LicitaMais AI

    Person(analyst, "Analista de Licitações", "Monitora editais, lê resumos, conversa com PDFs")
    Person(manager, "Gestor Comercial", "Decide prioridades via dashboard")
    Person(tenantAdmin, "Admin do Tenant", "Gerencia org, usuários, plano")
    Person(superAdmin, "Super Admin", "Opera a plataforma")

    System(licita, "LicitaMais AI", "Plataforma SaaS multi-tenant de inteligência em licitações")

    System_Ext(pncp, "PNCP API", "Portal Nacional de Contratações Públicas")
    System_Ext(openrouter, "OpenRouter", "Gateway de LLMs (GPT/Claude/Gemini)")
    System_Ext(stripe, "Stripe / Mercado Pago / Asaas", "Pagamentos e assinaturas")
    System_Ext(notif, "E-mail / WhatsApp / Telegram / Push", "Canais de notificação")

    Rel(analyst, licita, "Usa", "HTTPS")
    Rel(manager, licita, "Usa", "HTTPS")
    Rel(tenantAdmin, licita, "Administra", "HTTPS")
    Rel(superAdmin, licita, "Opera", "HTTPS")

    Rel(licita, pncp, "Sincroniza editais/contratos/documentos", "REST/JSON")
    Rel(licita, openrouter, "Gera resumos/embeddings/respostas", "REST")
    Rel(licita, stripe, "Cobra assinaturas", "REST/Webhook")
    Rel(licita, notif, "Dispara alertas", "API/SMTP")
```

---

## 2.2 Nível 2 — Container Diagram

```mermaid
C4Container
    title Container Diagram - LicitaMais AI

    Person(user, "Usuário", "Analista/Gestor/Admin")

    System_Boundary(licita, "LicitaMais AI") {
        Container(spa, "Web App", "Next.js / React", "SPA: dashboard, busca, chat, billing")
        Container(api, "API Gateway / BFF", "NestJS 11", "REST + Auth + RBAC + Swagger")
        Container(workers, "Workers", "NestJS + BullMQ", "Sync PNCP, RAG pipeline, IA, alertas")
        Container(scheduler, "Scheduler", "NestJS + BullMQ Repeatable Jobs", "Agenda sincronizações periódicas")

        ContainerDb(pg, "PostgreSQL 16", "RDBMS", "Dados relacionais multi-tenant (RLS + partitioning)")
        ContainerDb(redis, "Redis 7", "Cache + Broker", "Cache, rate limit, filas BullMQ")
        ContainerDb(qdrant, "Qdrant", "Vector DB", "Embeddings de chunks de documentos")
        ContainerDb(minio, "MinIO", "Object Storage", "PDFs originais e derivados")
    }

    System_Ext(pncp, "PNCP API", "Dados oficiais")
    System_Ext(openrouter, "OpenRouter", "LLMs")
    System_Ext(pay, "Gateways de Pagamento", "Stripe/MP/Asaas")
    System_Ext(channels, "Canais de Notificação", "E-mail/WhatsApp/Telegram/Push")

    Rel(user, spa, "Usa", "HTTPS")
    Rel(spa, api, "Chama", "REST/JSON + JWT")
    Rel(api, pg, "Lê/escreve", "SQL/TLS")
    Rel(api, redis, "Cache/enfileira", "RESP")
    Rel(api, qdrant, "Busca semântica", "gRPC/REST")
    Rel(api, minio, "URLs pré-assinadas", "S3")

    Rel(scheduler, redis, "Agenda jobs", "RESP")
    Rel(workers, redis, "Consome filas", "RESP")
    Rel(workers, pg, "Persiste dados", "SQL")
    Rel(workers, qdrant, "Indexa embeddings", "gRPC")
    Rel(workers, minio, "Lê/grava PDFs", "S3")
    Rel(workers, pncp, "Coleta dados", "REST")
    Rel(workers, openrouter, "IA/embeddings", "REST")
    Rel(workers, channels, "Envia alertas", "API/SMTP")
    Rel(api, pay, "Cobrança", "REST")
    Rel(pay, api, "Webhooks de pagamento", "HTTPS")
```

### Por que monólito modular + workers?
- **Time-to-market** do MVP com 1 deploy, evitando overhead de microsserviços prematuros.
- **Limites de domínio** já isolados por módulo NestJS, comunicando-se por **eventos** → extração futura para microsserviço é mecânica.
- **Workers separados** do processo HTTP para isolar carga pesada (sync, OCR, embeddings, IA) e escalar horizontalmente de forma independente.

---

## 2.3 Nível 3 — Component Diagram (API + Workers)

```mermaid
C4Component
    title Component Diagram - Núcleo da API

    Container_Boundary(api, "NestJS API") {
        Component(authM, "Auth Module", "JWT, RBAC, MFA, refresh rotation")
        Component(tenantM, "Tenant Module", "Orgs, convites, planos")
        Component(licitM, "Licitações Module", "CQRS: queries/commands")
        Component(alertM, "Alertas Module", "Regras + matching engine")
        Component(iaM, "IA Module", "Resumo/Classificação/Risco")
        Component(ragM, "RAG Module", "Ingestão + retrieval")
        Component(chatM, "Chat Module", "Orquestração de conversa")
        Component(dashM, "Dashboard Module", "Read models / KPIs")
        Component(billM, "Billing Module", "Assinaturas/webhooks")
        Component(pncpM, "PNCP Wrapper", "Client resiliente")
        Component(eventBus, "Event Bus", "Outbox + Redis Streams/BullMQ")
    }

    ContainerDb(pg, "PostgreSQL", "")
    ContainerDb(redis, "Redis", "")
    ContainerDb(qdrant, "Qdrant", "")
    System_Ext(or, "OpenRouter", "")
    System_Ext(pncp, "PNCP", "")

    Rel(authM, pg, "users/roles")
    Rel(tenantM, pg, "tenants/memberships")
    Rel(licitM, pg, "licitações")
    Rel(licitM, eventBus, "publica eventos")
    Rel(alertM, eventBus, "consome LicitacaoCriada")
    Rel(iaM, or, "prompts")
    Rel(ragM, qdrant, "upsert/search")
    Rel(ragM, or, "embeddings")
    Rel(chatM, ragM, "retrieval")
    Rel(chatM, or, "completions")
    Rel(dashM, pg, "read models")
    Rel(pncpM, pncp, "REST resiliente")
    Rel(eventBus, redis, "streams/queues")
```

---

## 2.4 Event Flow Diagram

Fluxo end-to-end de uma nova licitação até o alerta no celular do usuário.

```mermaid
flowchart LR
    A[Scheduler: job sync-licitacoes 5min] --> B[Worker PNCP Sync]
    B -->|GET /licitacoes| C[(PNCP API)]
    B --> D[Upsert Licitação no Postgres]
    D --> E{{Evento: LicitacaoCriada/Atualizada}}
    E --> F[Worker IA: Resumo + Classificação + Risco]
    F --> G[(Postgres: resumo)]
    F --> H{{Evento: ResumoGerado}}
    E --> I[Worker Documentos: baixa PDFs]
    I --> J[(MinIO)]
    J --> K[Worker RAG: OCR -> Chunk -> Embeddings]
    K --> L[(Qdrant)]
    K --> M{{Evento: DocumentoIndexado}}
    E --> N[Alert Matching Engine]
    H --> N
    N -->|match| O{{Evento: AlertaDisparado}}
    O --> P[Worker Notificações]
    P --> Q[E-mail / WhatsApp / Telegram / Push]
```

---

## 2.5 Sequence Diagrams

### 2.5.1 Sincronização de licitações (PNCP → DB → IA → Alerta)

```mermaid
sequenceDiagram
    autonumber
    participant SCH as Scheduler
    participant Q as BullMQ (Redis)
    participant W as Worker Sync
    participant PNCP as PNCP API
    participant DB as PostgreSQL
    participant EB as Event Bus
    participant IAW as Worker IA
    participant OR as OpenRouter
    participant AL as Alert Engine
    participant NT as Notif Worker

    SCH->>Q: enqueue sync-licitacoes (repeatable 5m)
    Q->>W: deliver job
    W->>PNCP: GET /licitacoes?dataPublicacao=...
    PNCP-->>W: 200 OK (página N)
    W->>DB: upsert licitações (idempotente por pncp_id+hash)
    W->>EB: publish LicitacaoCriada (via Outbox)
    EB->>IAW: LicitacaoCriada
    IAW->>OR: prompt resumo/classificação/risco
    OR-->>IAW: JSON estruturado
    IAW->>DB: salva resumo + tags + risco
    IAW->>EB: publish ResumoGerado
    EB->>AL: LicitacaoCriada + ResumoGerado
    AL->>DB: avalia regras de alerta do tenant
    AL->>EB: publish AlertaDisparado (se match)
    EB->>NT: AlertaDisparado
    NT-->>NT: envia e-mail/whatsapp/telegram/push
```

### 2.5.2 Chat com edital (RAG)

```mermaid
sequenceDiagram
    autonumber
    participant U as Usuário (SPA)
    participant API as NestJS API
    participant EMB as Embeddings (OpenRouter)
    participant QD as Qdrant
    participant DB as PostgreSQL
    participant LLM as LLM (OpenRouter)

    U->>API: POST /chat {licitacaoId, pergunta}
    API->>API: valida tenant + RBAC + rate limit + quota
    API->>EMB: embedding(pergunta)
    EMB-->>API: vetor
    API->>QD: search(collection=tenant, filter=licitacaoId, topK=8)
    QD-->>API: chunks relevantes + metadados
    API->>DB: carrega metadados/títulos dos docs
    API->>LLM: prompt (sistema + contexto + pergunta + citações)
    LLM-->>API: resposta + referências
    API->>DB: salva mensagem + custo/tokens
    API-->>U: resposta com citações (página/trecho)
```

### 2.5.3 Login com Refresh Token Rotation

```mermaid
sequenceDiagram
    autonumber
    participant U as Cliente
    participant API as Auth Module
    participant DB as PostgreSQL
    participant R as Redis

    U->>API: POST /auth/login {email, senha}
    API->>DB: valida credenciais (argon2)
    API->>API: gera access (15m) + refresh (7d, jti)
    API->>R: persiste refresh jti (família, hash)
    API-->>U: access + refresh (httpOnly cookie)
    U->>API: POST /auth/refresh {refresh}
    API->>R: valida jti (não revogado)
    alt reuse detectado
        API->>R: revoga família inteira
        API-->>U: 401 (sessão comprometida)
    else válido
        API->>R: rotaciona jti (revoga antigo)
        API-->>U: novo access + refresh
    end
```

---

## 2.6 Decisões Arquiteturais (ADRs resumidas)

| ADR | Decisão | Justificativa |
|---|---|---|
| ADR-01 | Monólito modular NestJS + workers | Velocidade no MVP, baixo acoplamento via eventos |
| ADR-02 | Multi-tenant com schema compartilhado + RLS | Densidade de custo + isolamento via Postgres RLS (ver doc 03) |
| ADR-03 | BullMQ sobre Redis | Filas confiáveis, repeatable jobs, retries e backoff nativos |
| ADR-04 | Outbox Pattern para eventos | Consistência entre escrita no DB e publicação de evento |
| ADR-05 | OpenRouter como gateway de LLM | Multi-modelo, fallback, controle de custo num só lugar |
| ADR-06 | Qdrant para vetores | Filtros por payload (tenant/licitação), hybrid search, performático |
| ADR-07 | MinIO (S3) para PDFs | Storage barato, URLs pré-assinadas, compatível com cloud |
| ADR-08 | OpenTelemetry first | Tracing distribuído entre API e workers desde o dia 1 |
