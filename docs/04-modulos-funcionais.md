# 04 — Módulos Funcionais

Cada módulo segue a mesma anatomia (Clean Architecture): `domain` (entidades, value objects, regras), `application` (casos de uso CQRS), `infrastructure` (repos, clients), `interface` (controllers, DTOs). Ver doc 08.

---

## 4.1 Módulo de Autenticação (`auth`)

### Funcionalidades
- Login (e-mail + senha, hash **Argon2id**)
- Logout (revoga refresh)
- Refresh Token com **rotação** + detecção de reuso (token family)
- Cadastro (signup) com criação de tenant + owner
- Recuperação de senha (token de uso único, expira em 1h)
- Verificação de e-mail (token, bloqueia recursos sensíveis até verificar)
- MFA opcional (TOTP — Google Authenticator) com códigos de recuperação

### RBAC — Perfis e permissões

| Role | Escopo | Capacidades |
|---|---|---|
| `SUPER_ADMIN` | Plataforma (cross-tenant) | Operação, suporte, métricas globais, gestão de tenants |
| `ADMIN` | Tenant | Gerencia org, usuários, plano, billing, todas as features |
| `MANAGER` | Tenant | Gerencia equipe + recursos, vê billing (read), configura alertas |
| `ANALYST` | Tenant | Usa licitações, alertas, IA, RAG, chat; cria filtros/favoritos |
| `USER` | Tenant | Consulta licitações, recebe alertas, uso limitado de IA |

```mermaid
flowchart LR
    SUPER_ADMIN --> ADMIN --> MANAGER --> ANALYST --> USER
```

Permissões implementadas via **CASL** (ability-based) + `@Roles()` guard. Exemplo de matriz:

| Ação | SUPER_ADMIN | ADMIN | MANAGER | ANALYST | USER |
|---|:--:|:--:|:--:|:--:|:--:|
| Gerenciar billing | ✅ | ✅ | 👁️ | ❌ | ❌ |
| Convidar usuários | ✅ | ✅ | ✅ | ❌ | ❌ |
| Criar alerta | ✅ | ✅ | ✅ | ✅ | ❌ |
| Chat IA / RAG | ✅ | ✅ | ✅ | ✅ | limitado |
| Ver licitações | ✅ | ✅ | ✅ | ✅ | ✅ |
| Painel global | ✅ | ❌ | ❌ | ❌ | ❌ |

### Tokens
- **Access token**: JWT (RS256), TTL 15min, claims `{sub, tenantId, role, jti}`.
- **Refresh token**: opaco + `jti`, TTL 7d, armazenado hasheado no Redis com família; rotação a cada uso.

### Endpoints (resumo)
`POST /auth/register` · `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `POST /auth/verify-email` · `POST /auth/mfa/enable` · `POST /auth/mfa/verify`

---

## 4.2 Módulo Tenant (`tenant`)

### Funcionalidades
- Criar organização (com plano inicial / trial)
- Convidar usuários (e-mail + role, token expira em 7d)
- Remover / desativar usuários
- Definir permissões (atribuir/alterar roles)
- Configurar plano (vincula ao Billing)

### Entidades
`Tenant`, `Membership` (user↔tenant↔role), `Invite`, `TenantSettings`.

### Regras
- Owner não pode ser removido sem transferir ownership.
- Limite de assentos (seats) por plano — bloqueio ao exceder.
- Convite consome assento somente ao aceitar.

### Eventos: `TenantCriado`, `UsuarioConvidado`.

---

## 4.3 Módulo Wrapper PNCP (`pncp`)

Cliente resiliente e observável para a API oficial do PNCP. **Toda** comunicação externa passa por aqui.

### Responsabilidades e implementação

| Responsabilidade | Implementação |
|---|---|
| **Retry** | Exponential backoff + jitter (ex.: 3 tentativas, base 500ms) para 5xx/timeout |
| **Cache** | Redis com TTL por endpoint (listas curtas; detalhes longos); `ETag`/`If-Modified-Since` quando disponível |
| **Rate Limiting** | Token bucket por endpoint para respeitar limites do PNCP e proteger a origem |
| **Circuit Breaker** | Estados closed/open/half-open (ex.: `opossum`); abre após N falhas, half-open com probe |
| **Observabilidade** | Spans OTel por chamada (latência, status), métricas Prometheus, log estruturado |
| **Controle de erros** | Erros tipados (`PncpNotFoundError`, `PncpRateLimitError`, `PncpUnavailableError`) |
| **Versionamento** | Camada anti-corrupção: DTOs do PNCP → modelo de domínio interno; versão da API isolada |

```mermaid
flowchart LR
    C[Domínio] --> AC[Anti-Corruption Layer]
    AC --> RL[Rate Limiter] --> CB[Circuit Breaker] --> RT[Retry] --> CA[Cache] --> H[HTTP Client]
    H --> PNCP[(PNCP API)]
    H -.métricas/traces.-> OTel[(OpenTelemetry)]
```

### Endpoints monitorados (consulta pública PNCP)
`Licitações` · `Contratações` · `PCA (Plano de Contratações Anual)` · `Contratos` · `Atas` · `Itens` · `Documentos`.

> Cada endpoint tem um *fetcher* idempotente que normaliza paginação, datas (timezone America/Sao_Paulo) e códigos de órgão/unidade.

---

## 4.4 Módulo Scheduler (`scheduler`)

Sincronização automática via **BullMQ repeatable jobs** sobre Redis, processados por **workers** dedicados.

| Recurso | Frequência | Fila | Estratégia |
|---|---|---|---|
| Licitações | **5 min** | `sync:licitacoes` | Janela incremental por `dataPublicacao`/`dataAtualizacao` |
| Documentos | **30 min** | `sync:documentos` | Baixa novos PDFs de licitações ativas |
| Contratos | **1 hora** | `sync:contratos` | Incremental |
| PCA | **24 horas** | `sync:pca` | Full por ano vigente |

### Garantias
- **Idempotência**: upsert por chave natural (`pncp_id` + hash de conteúdo); evita duplicação.
- **Backfill**: job sob demanda para reprocessar período histórico.
- **Dead Letter Queue**: jobs falhos após N retries vão para DLQ + alerta operacional.
- **Concorrência controlada**: `concurrency` e `limiter` por fila para não estourar o PNCP.
- **Distributed lock** (Redis) para evitar sobreposição do mesmo job em múltiplas réplicas.

```mermaid
flowchart TD
    SCH[Scheduler] -->|repeatable 5m| Q1[sync:licitacoes]
    SCH -->|repeatable 30m| Q2[sync:documentos]
    SCH -->|repeatable 1h| Q3[sync:contratos]
    SCH -->|repeatable 24h| Q4[sync:pca]
    Q1 & Q2 & Q3 & Q4 --> W[Pool de Workers]
    W -->|falha N retries| DLQ[(Dead Letter Queue)]
```

---

## 4.5 Módulo Licitações (`licitacoes`)

### Entidades
`Licitacao`, `Item`, `Orgao`, `Unidade`, `Categoria` (ver ER no doc 06).

### Funcionalidades
- **Consulta** por id (detalhe completo: itens, órgão, documentos, resumo IA).
- **Pesquisa** full-text (Postgres `tsvector` + trigram) e semântica (Qdrant).
- **Filtros**: UF, município, órgão, modalidade, faixa de valor, situação, data, categoria, CNAE.
- **Favoritos** (por usuário/tenant).
- **Histórico** de alterações (versões da licitação) e histórico de consultas do usuário.

### Padrão CQRS
- **Commands**: `FavoritarLicitacaoCommand`, `MarcarRelevanteCommand`.
- **Queries**: `BuscarLicitacoesQuery`, `ObterLicitacaoQuery` (lê de read models otimizados para o dashboard).

---

## 4.6 Módulo Alertas Inteligentes (`alertas`)

### Regras de alerta (critérios combináveis)
- Palavra-chave (texto/objeto) · CNAE · Cidade · Estado · Faixa de valor · Categoria.
- Operadores: `AND/OR`, inclusão/exclusão de termos.

### Matching Engine
Avalia novas licitações (evento `LicitacaoCriada`/`ResumoGerado`) contra as regras ativas dos tenants:

```mermaid
flowchart LR
    E[Evento LicitacaoCriada] --> M[Matching Engine]
    R[(Regras de Alerta ativas)] --> M
    M -->|match + dedup| A[AlertaDisparado]
    A --> D[Dispatcher por canal]
    D --> EM[E-mail]
    D --> WA[WhatsApp]
    D --> TG[Telegram]
    D --> PU[Push]
```

- **Deduplicação**: não notifica a mesma licitação duas vezes para a mesma regra.
- **Agrupamento/digest**: opção de resumo diário em vez de tempo real.
- **Quiet hours** e preferências de canal por usuário.

### Canais
| Canal | Integração | Disponibilidade |
|---|---|---|
| E-mail | SMTP/Resend/SES | MVP |
| WhatsApp | API Cloud (Meta) | V2 |
| Telegram | Bot API | V2 |
| Push | Web Push / FCM | V2 |

### Evento: `AlertaDisparado`.

---

## 4.7 Módulo IA (`ia`)

Orquestra prompts via **OpenRouter** (detalhes de modelos/fallback/custos no doc 10).

### 4.7.1 Resumo Executivo
Saída estruturada (JSON validado por schema) contendo:
- **Objeto** da contratação
- **Prazo** (datas relevantes: abertura, entrega, vigência)
- **Valor** estimado/limite
- **Exigências** (habilitação técnica/jurídica/fiscal)
- **Pontos críticos** (garantia, visita técnica, penalidades)
- **Checklist** acionável de habilitação

### 4.7.2 Classificação
Categorias: `Tecnologia`, `Saúde`, `Educação`, `Construção`, `Segurança`, `Serviços` (multi-label com score de confiança).

### 4.7.3 Análise de Risco
Classificação `Baixo` / `Médio` / `Alto` com **justificativas** (ex.: exigência de garantia alta, prazo curto, restrição de marca, histórico do órgão).

```mermaid
flowchart LR
    L[Licitação + Documentos] --> P[Prompt Builder]
    P --> OR[OpenRouter]
    OR --> V[Validação JSON Schema]
    V -->|ok| DB[(Resumo/Tags/Risco)]
    V -->|inválido| RT[Retry/Repair com modelo fallback]
    DB --> EV[ResumoGerado]
```

### Controles
- **Saída estruturada** (JSON Schema / function-calling) com validação e auto-reparo.
- **Cache de resultados** por hash do conteúdo (evita reprocessar o mesmo edital).
- **Orçamento de tokens** por tenant/plano; registro de custo por chamada.

---

## 4.8 Módulo RAG (`rag`)

Pipeline completo de ingestão e recuperação.

```mermaid
flowchart LR
    PDF[PDF do edital] --> OCR[OCR / extração de texto]
    OCR --> CH[Chunking semântico c/ overlap]
    CH --> EM[Embeddings - OpenRouter]
    EM --> QD[(Qdrant: upsert c/ metadados)]
    QD --> RE[Retrieval - hybrid search]
    RE --> LLM[LLM - resposta com citações]
```

### Etapas
1. **Upload / Ingestão**: PDF vai para MinIO; cria registro `document` (status `PENDING`).
2. **OCR / extração**: texto nativo (pdf-parse) com fallback OCR (Tesseract) para PDFs escaneados; preserva nº de página.
3. **Chunking**: ~500–800 tokens com overlap de ~80; mantém `page`, `section`.
4. **Embeddings**: modelo de embeddings via OpenRouter; batch.
5. **Qdrant**: upsert com payload `{tenant_id, document_id, licitacao_id, page, chunk_index}`.
6. **Retrieval**: hybrid (denso + BM25/esparso) com filtro obrigatório por `tenant_id` (+ `licitacao_id`/`document_id`).

### Funcionalidades
- Upload, Indexação, **Reindexação** (ao trocar modelo/estratégia), Busca semântica, Perguntas sobre documentos.
- Status do documento: `PENDING → PROCESSING → INDEXED → FAILED` (com retry).

### Evento: `DocumentoIndexado`.

---

## 4.9 Módulo Chat IA (`chat`)

Conversa contextual com editais usando o RAG. Exemplos de perguntas suportadas:
- "Resuma este edital"
- "Quais documentos são exigidos?"
- "Existe garantia contratual?"
- "Existe visita técnica?"
- "Quais riscos existem?"
- "Gere checklist de habilitação"

### Funcionamento
- Sessão de chat vinculada a uma licitação/documento (`chat_session`, `chat_message`).
- Cada pergunta: embedding → retrieval (Qdrant) → prompt com contexto + histórico → LLM → resposta **com citações** (página/trecho).
- **Memória**: histórico resumido para caber no contexto; janela deslizante.
- **Guardrails**: responde apenas com base no contexto recuperado; quando não há evidência, declara incerteza (reduz alucinação).
- **Custo/tokens** registrados por mensagem; respeita quota do plano.

---

## 4.10 Módulo Dashboard (`dashboard`)

KPIs por tenant, servidos de **read models** materializados (rápidos, < 2s):

| KPI | Descrição |
|---|---|
| Licitações monitoradas | Total no escopo dos filtros do tenant |
| Valor total | Soma dos valores estimados monitorados |
| Alertas enviados | No período (por canal) |
| Novos editais | Publicados no período |
| Contratos | Contratos sincronizados |
| PDFs indexados | Documentos prontos para RAG |
| Consultas IA | Nº de chamadas + custo/tokens |

- Filtros por período, UF, categoria.
- Atualização via projeções de eventos (`ResumoGerado`, `AlertaDisparado`, `DocumentoIndexado`) → tabelas de agregação.

---

## 4.11 Módulo Billing (`billing`)

### Integrações
- **Stripe** (MVP — cartão internacional/recorrência), **Mercado Pago** e **Asaas** (V2 — Pix/boleto/cartão BR).
- Camada de abstração `PaymentGateway` (Strategy) para multi-provedor.

### Planos

| Plano | Preço (ref.) | Seats | Alertas | IA (tokens/mês) | Storage RAG | Canais |
|---|---|---|---|---|---|---|
| FREE | R$ 0 | 1 | 1 regra | baixo | 50 MB | E-mail |
| STARTER | R$ 99 | 3 | 5 regras | médio | 1 GB | E-mail |
| PRO | R$ 299 | 10 | 25 regras | alto | 10 GB | + WhatsApp/Telegram |
| BUSINESS | R$ 799 | 30 | ilimitado | muito alto | 50 GB | todos |
| ENTERPRISE | sob consulta | custom | custom | custom | custom | todos + SLA/SSO |

### Funcionalidades
- **Assinaturas**, **Trials** (14 dias), **Upgrade**, **Downgrade** (proration), **Cancelamento** (fim do ciclo).
- **Webhooks** de pagamento (idempotentes) atualizam estado da `subscription`.
- **Enforcement de limites** via guard de quota (seats, alertas, tokens, storage).

```mermaid
sequenceDiagram
    autonumber
    participant U as Admin Tenant
    participant API as Billing
    participant PG as Gateway (Stripe/MP/Asaas)
    participant DB as PostgreSQL
    participant EB as Event Bus

    U->>API: POST /billing/subscribe {plano}
    API->>PG: cria customer + subscription
    PG-->>API: subscription pendente
    PG-->>API: webhook payment.succeeded
    API->>DB: ativa subscription + atualiza limites
    API->>EB: PagamentoAprovado
    API-->>U: plano ativo
```

### Evento: `PagamentoAprovado`.
