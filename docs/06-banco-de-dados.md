# 06 — Banco de Dados (PostgreSQL 16)

## 6.1 Modelo ER Completo

```mermaid
erDiagram
    TENANT ||--o{ MEMBERSHIP : tem
    USER ||--o{ MEMBERSHIP : participa
    TENANT ||--o{ INVITE : emite
    TENANT ||--|| SUBSCRIPTION : possui
    SUBSCRIPTION }o--|| PLAN : referencia
    SUBSCRIPTION ||--o{ INVOICE : gera

    TENANT ||--o{ FILTER : define
    TENANT ||--o{ ALERT_RULE : define
    ALERT_RULE ||--o{ ALERT_EVENT : dispara
    TENANT ||--o{ FAVORITE : marca
    USER ||--o{ FAVORITE : cria

    ORGAO ||--o{ UNIDADE : possui
    ORGAO ||--o{ LICITACAO : publica
    UNIDADE ||--o{ LICITACAO : conduz
    CATEGORIA ||--o{ LICITACAO : classifica
    LICITACAO ||--o{ ITEM : contem
    LICITACAO ||--o{ DOCUMENTO : anexa
    LICITACAO ||--o| RESUMO_IA : possui
    LICITACAO ||--o{ LICITACAO_HISTORICO : versiona
    LICITACAO ||--o{ CONTRATO : origina
    LICITACAO ||--o{ ATA : gera

    DOCUMENTO ||--o{ DOC_CHUNK : segmenta
    DOCUMENTO ||--o| DOC_INDEX_STATUS : status

    TENANT ||--o{ CHAT_SESSION : possui
    CHAT_SESSION ||--o{ CHAT_MESSAGE : contem
    LICITACAO ||--o{ CHAT_SESSION : sobre

    TENANT ||--o{ AUDIT_LOG : registra
    TENANT ||--o{ OUTBOX_EVENT : emite
    TENANT ||--o{ AI_USAGE : consome
```

---

## 6.2 Entidades e Campos (principais)

### Identidade & Tenancy

```sql
CREATE TABLE tenants (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT UNIQUE NOT NULL,
  status        TEXT NOT NULL DEFAULT 'TRIAL', -- TRIAL|ACTIVE|PAST_DUE|SUSPENDED|CANCELLED
  tier          TEXT NOT NULL DEFAULT 'SHARED', -- SHARED|DEDICATED (Enterprise)
  settings      JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ
);

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         CITEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name          TEXT,
  email_verified_at TIMESTAMPTZ,
  mfa_secret    TEXT,           -- cifrado
  mfa_enabled   BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ
);

CREATE TABLE memberships (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL REFERENCES tenants(id),
  user_id    UUID NOT NULL REFERENCES users(id),
  role       TEXT NOT NULL, -- SUPER_ADMIN|ADMIN|MANAGER|ANALYST|USER
  status     TEXT NOT NULL DEFAULT 'ACTIVE',
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE invites (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL REFERENCES tenants(id),
  email      CITEXT NOT NULL,
  role       TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ
);
```

### Domínio de Licitações

```sql
CREATE TABLE orgaos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj        TEXT,
  razao_social TEXT NOT NULL,
  esfera      TEXT,  -- federal|estadual|municipal
  poder       TEXT,
  uf          CHAR(2),
  municipio   TEXT
);

CREATE TABLE unidades (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  orgao_id    UUID NOT NULL REFERENCES orgaos(id),
  codigo      TEXT,
  nome        TEXT NOT NULL,
  uf          CHAR(2),
  municipio   TEXT
);

CREATE TABLE categorias (
  id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome  TEXT UNIQUE NOT NULL
);

CREATE TABLE licitacoes (
  id              UUID DEFAULT gen_random_uuid(),
  tenant_id       UUID,                 -- NULL = dado global; copiado p/ leitura por RLS view
  pncp_id         TEXT NOT NULL,        -- identificador único no PNCP
  content_hash    TEXT NOT NULL,        -- idempotência
  orgao_id        UUID REFERENCES orgaos(id),
  unidade_id      UUID REFERENCES unidades(id),
  categoria_id    UUID REFERENCES categorias(id),
  objeto          TEXT NOT NULL,
  modalidade      TEXT,
  situacao        TEXT,
  valor_estimado  NUMERIC(18,2),
  uf              CHAR(2),
  municipio       TEXT,
  data_publicacao TIMESTAMPTZ NOT NULL,
  data_abertura   TIMESTAMPTZ,
  data_atualizacao TIMESTAMPTZ,
  search_vector   TSVECTOR,
  raw             JSONB,                -- payload original PNCP (anti-corruption)
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, data_publicacao)     -- inclui chave de partição
) PARTITION BY RANGE (data_publicacao);

CREATE TABLE itens (
  id            UUID DEFAULT gen_random_uuid(),
  licitacao_id  UUID NOT NULL,
  numero        INT,
  descricao     TEXT,
  quantidade    NUMERIC(18,4),
  unidade_medida TEXT,
  valor_unitario NUMERIC(18,2),
  cnae          TEXT,
  PRIMARY KEY (id)
);
```

### Documentos & RAG

```sql
CREATE TABLE documentos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  licitacao_id  UUID,
  nome          TEXT NOT NULL,
  storage_key   TEXT NOT NULL,    -- caminho no MinIO
  mime_type     TEXT,
  size_bytes    BIGINT,
  pncp_doc_id   TEXT,
  status        TEXT NOT NULL DEFAULT 'PENDING', -- PENDING|PROCESSING|INDEXED|FAILED
  pages         INT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE doc_chunks (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  documento_id  UUID NOT NULL REFERENCES documentos(id),
  chunk_index   INT NOT NULL,
  page          INT,
  content       TEXT NOT NULL,
  qdrant_point_id UUID NOT NULL,  -- correlação com Qdrant
  token_count   INT
);
```

### IA, Chat, Resumo

```sql
CREATE TABLE resumos_ia (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  licitacao_id  UUID NOT NULL,
  objeto        TEXT,
  prazos        JSONB,
  valor         JSONB,
  exigencias    JSONB,
  pontos_criticos JSONB,
  checklist     JSONB,
  categorias    TEXT[],       -- classificação multi-label
  risco         TEXT,         -- BAIXO|MEDIO|ALTO
  risco_justificativa TEXT,
  model         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, licitacao_id)
);

CREATE TABLE chat_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL,
  user_id       UUID NOT NULL,
  licitacao_id  UUID,
  title         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chat_messages (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    UUID NOT NULL REFERENCES chat_sessions(id),
  role          TEXT NOT NULL, -- user|assistant|system
  content       TEXT NOT NULL,
  citations     JSONB,
  tokens_in     INT,
  tokens_out    INT,
  cost_usd      NUMERIC(10,6),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_usage (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL,
  feature     TEXT NOT NULL,   -- resumo|classificacao|risco|chat|embedding
  model       TEXT,
  tokens_in   INT, tokens_out INT,
  cost_usd    NUMERIC(10,6),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
) PARTITION BY RANGE (created_at);
```

### Alertas, Filtros, Favoritos

```sql
CREATE TABLE filters (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL,
  user_id    UUID,
  name       TEXT NOT NULL,
  criteria   JSONB NOT NULL,  -- {keywords, cnae[], uf[], municipios[], valorMin, valorMax, categorias[]}
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE alert_rules (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL,
  name       TEXT NOT NULL,
  criteria   JSONB NOT NULL,
  channels   TEXT[] NOT NULL, -- {EMAIL, WHATSAPP, TELEGRAM, PUSH}
  mode       TEXT NOT NULL DEFAULT 'REALTIME', -- REALTIME|DIGEST
  active     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE alert_events (
  id           UUID DEFAULT gen_random_uuid(),
  tenant_id    UUID NOT NULL,
  alert_rule_id UUID NOT NULL,
  licitacao_id UUID NOT NULL,
  channel      TEXT NOT NULL,
  status       TEXT NOT NULL, -- QUEUED|SENT|FAILED
  sent_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, created_at),
  UNIQUE (alert_rule_id, licitacao_id, channel)   -- dedup
) PARTITION BY RANGE (created_at);

CREATE TABLE favorites (
  tenant_id  UUID NOT NULL,
  user_id    UUID NOT NULL,
  licitacao_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, licitacao_id)
);
```

### Billing & Auditoria & Outbox

```sql
CREATE TABLE plans (
  id    TEXT PRIMARY KEY,  -- FREE|STARTER|PRO|BUSINESS|ENTERPRISE
  limits JSONB NOT NULL    -- {seats, alerts, aiTokens, storageMb, channels[]}
);

CREATE TABLE subscriptions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id),
  plan_id       TEXT NOT NULL REFERENCES plans(id),
  provider      TEXT NOT NULL, -- STRIPE|MERCADOPAGO|ASAAS
  provider_ref  TEXT,
  status        TEXT NOT NULL, -- TRIALING|ACTIVE|PAST_DUE|CANCELED
  trial_ends_at TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoices (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL,
  subscription_id UUID NOT NULL,
  amount     NUMERIC(12,2),
  currency   TEXT DEFAULT 'BRL',
  status     TEXT,  -- PAID|OPEN|FAILED
  provider_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id         UUID DEFAULT gen_random_uuid(),
  tenant_id  UUID NOT NULL,
  user_id    UUID,
  action     TEXT NOT NULL,
  resource   TEXT,
  ip         INET,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE outbox_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID,
  aggregate   TEXT NOT NULL,
  event_type  TEXT NOT NULL,
  payload     JSONB NOT NULL,
  status      TEXT NOT NULL DEFAULT 'PENDING', -- PENDING|PUBLISHED|FAILED
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
```

---

## 6.3 Índices

```sql
-- Busca e filtros de licitações
CREATE INDEX idx_licitacoes_search ON licitacoes USING GIN (search_vector);
CREATE INDEX idx_licitacoes_objeto_trgm ON licitacoes USING GIN (objeto gin_trgm_ops);
CREATE INDEX idx_licitacoes_tenant_pub ON licitacoes (tenant_id, data_publicacao DESC);
CREATE INDEX idx_licitacoes_uf_valor ON licitacoes (uf, valor_estimado);
CREATE INDEX idx_licitacoes_categoria ON licitacoes (categoria_id);
CREATE UNIQUE INDEX uq_licitacoes_pncp ON licitacoes (pncp_id, data_publicacao);

-- Itens / CNAE
CREATE INDEX idx_itens_licitacao ON itens (licitacao_id);
CREATE INDEX idx_itens_cnae ON itens (cnae);

-- Documentos / chunks
CREATE INDEX idx_docs_tenant_status ON documentos (tenant_id, status);
CREATE INDEX idx_chunks_doc ON doc_chunks (documento_id, chunk_index);

-- Multitenancy hot paths
CREATE INDEX idx_alert_rules_tenant_active ON alert_rules (tenant_id) WHERE active;
CREATE INDEX idx_favorites_user ON favorites (tenant_id, user_id);
CREATE INDEX idx_ai_usage_tenant_time ON ai_usage (tenant_id, created_at DESC);

-- Outbox dispatcher
CREATE INDEX idx_outbox_pending ON outbox_events (status, created_at) WHERE status = 'PENDING';
```

> Extensões necessárias: `pg_trgm`, `citext`, `pgcrypto` (gen_random_uuid), opcional `unaccent` para busca PT-BR.

---

## 6.4 Estratégias de Particionamento

Tabelas de **alto volume e crescimento temporal** são particionadas por `RANGE` em coluna de data, com criação automática de partições mensais (job `pg_partman` ou rotina própria) e descarte/arquivamento por política de retenção.

| Tabela | Chave de partição | Granularidade | Retenção |
|---|---|---|---|
| `licitacoes` | `data_publicacao` | Mensal | quente 12m, frio em archive |
| `alert_events` | `created_at` | Mensal | 12 meses |
| `audit_logs` | `created_at` | Mensal | 24 meses (LGPD) |
| `ai_usage` | `created_at` | Mensal | 24 meses |

```sql
-- Exemplo de partição mensal
CREATE TABLE licitacoes_2026_06 PARTITION OF licitacoes
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
```

### Decisões complementares
- **Particionamento por data** (não por tenant) na maioria das tabelas: o volume é dominado por tempo; evita milhares de partições por tenant. Isolamento de tenant é por **RLS** (doc 03).
- **Enterprise dedicado**: tenants isolados podem ir para schema/instância própria, mantendo o mesmo DDL.
- **Read replicas** para dashboard/relatórios; primary para escrita/sync.
- **Vacuum/autovacuum** ajustado para tabelas hot; `BRIN` em colunas de data para varreduras analíticas, quando aplicável.
