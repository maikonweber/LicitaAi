# 03 — Arquitetura Multi-Tenant

## 3.1 Conceito

Cada **Tenant** (organização cliente) é uma fronteira lógica que contém: usuários, filtros, alertas, documentos, histórico e configurações. Toda entidade de negócio carrega `tenant_id` e é isolada por padrão.

```mermaid
erDiagram
    TENANT ||--o{ USER : possui
    TENANT ||--o{ FILTER : possui
    TENANT ||--o{ ALERT_RULE : possui
    TENANT ||--o{ DOCUMENT : possui
    TENANT ||--o{ AUDIT_LOG : registra
    TENANT ||--|| SUBSCRIPTION : assina
    TENANT ||--o{ FAVORITE : possui
```

---

## 3.2 Estratégias de Banco — Comparativo

| Estratégia | Isolamento | Custo/Densidade | Complexidade | Operação |
|---|---|---|---|---|
| **Database-per-tenant** | Máximo | Baixa (caro) | Alta (N migrations) | Difícil em 10k tenants |
| **Schema-per-tenant** | Alto | Média | Média (N schemas) | Postgres sofre com milhares de schemas |
| **Shared schema + `tenant_id` + RLS** | Bom (lógico) | Alta (barato) | Baixa | Escala para 10k+ tenants |

### ✅ Decisão: **Shared Schema + `tenant_id` + Row-Level Security (RLS)** com caminho de upgrade

**Justificativa:**
- O requisito é **10.000 tenants / 500.000 usuários / milhões de licitações**. Database-per-tenant e schema-per-tenant não escalam operacionalmente (migrations, conexões, backups, catálogo do Postgres degrada com milhares de schemas).
- **RLS do PostgreSQL** garante isolamento no nível do banco — mesmo um bug na aplicação não vaza dados entre tenants, pois o filtro é aplicado pelo próprio Postgres.
- **Estratégia híbrida de upgrade**: tenants **Enterprise** que exigem isolamento físico (SLA, data residency) recebem **schema dedicado ou instância dedicada** (namespace K8s isolado). O código permanece o mesmo; muda apenas a connection string/roteamento por tenant.

```mermaid
flowchart TD
    A[Request c/ JWT] --> B[Tenant Resolver]
    B --> C{Tier do Tenant}
    C -->|FREE..BUSINESS| D[(Pool Compartilhado<br/>shared schema + RLS)]
    C -->|ENTERPRISE isolado| E[(Schema/Instância Dedicada)]
```

---

## 3.3 Implementação do Isolamento (RLS)

### 3.3.1 Política RLS no PostgreSQL

```sql
-- Toda tabela de negócio tem tenant_id NOT NULL
ALTER TABLE licitacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE licitacoes FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON licitacoes
  USING (tenant_id = current_setting('app.current_tenant')::uuid);

-- Repetir para: users, filters, alert_rules, documents, favorites,
-- chat_sessions, audit_logs, etc.
```

### 3.3.2 Injeção do contexto de tenant por request (NestJS)

A cada request HTTP / job, abre-se uma transação e define-se a variável de sessão. Um interceptor/middleware resolve o `tenant_id` do JWT e o injeta:

```typescript
// tenant-context.middleware.ts (resumo)
@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  async use(req: Request, _res: Response, next: NextFunction) {
    const tenantId = req.user?.tenantId; // vem do JWT validado
    if (!tenantId) throw new UnauthorizedException('Tenant ausente');
    // AsyncLocalStorage guarda o contexto para a query layer
    TenantStore.run({ tenantId }, () => next());
  }
}
```

```typescript
// na camada de persistência, antes de cada query/transação:
await queryRunner.query(`SET LOCAL app.current_tenant = $1`, [tenantId]);
```

> Usa-se `SET LOCAL` dentro de transação para evitar vazamento de contexto entre conexões reutilizadas do pool.

### 3.3.3 Isolamento em outras camadas

| Recurso | Estratégia de isolamento |
|---|---|
| PostgreSQL | `tenant_id` + RLS + `SET LOCAL app.current_tenant` |
| Redis / Cache | Prefixo de chave `tenant:{id}:...` |
| BullMQ jobs | Payload sempre carrega `tenantId`; filas podem ser segmentadas por tier |
| Qdrant | Collection por tenant **ou** collection compartilhada com `payload.tenant_id` + filtro obrigatório (ver doc 10) |
| MinIO | Bucket compartilhado com prefixo `tenants/{tenantId}/...` e políticas IAM |
| Logs/Tracing | `tenant_id` como atributo em todos os spans e logs |

---

## 3.4 Segurança Multi-Tenant

- **Defense in depth**: validação na aplicação (guard) **e** no banco (RLS). Nunca confiar só na aplicação.
- **Tenant ID nunca vem do client** em parâmetros — sempre derivado do JWT assinado.
- **Cross-tenant guard**: qualquer recurso acessado por id é validado contra o tenant do token.
- **Rate limiting e quotas por tenant** (plano define limites de IA, sync, storage).
- **Auditoria**: toda ação sensível gera `audit_log` com `tenant_id`, `user_id`, `action`, `ip`, `metadata`.
- **Criptografia**: dados em repouso (Postgres/MinIO) e em trânsito (TLS). Segredos por tenant (ex.: tokens de canais de notificação) cifrados com envelope encryption (KMS).
- **LGPD**: base legal por finalidade, direito ao esquecimento (soft-delete + purge job por tenant), DPA, retenção configurável.

---

## 3.5 Ciclo de Vida do Tenant

```mermaid
stateDiagram-v2
    [*] --> Trial: signup
    Trial --> Active: pagamento aprovado
    Trial --> Expired: trial vence
    Active --> PastDue: falha de cobrança
    PastDue --> Active: regulariza
    PastDue --> Suspended: inadimplência
    Suspended --> Active: regulariza
    Suspended --> Cancelled: cancelamento
    Expired --> Active: assina
    Cancelled --> [*]: purge (LGPD, após retenção)
```

Eventos emitidos: `TenantCriado`, `UsuarioConvidado`, `PagamentoAprovado` (ver doc 07).

---

## 3.6 Onboarding de Tenant (sequência)

```mermaid
sequenceDiagram
    autonumber
    participant U as Owner
    participant API as API
    participant DB as PostgreSQL
    participant EB as Event Bus
    participant MAIL as E-mail

    U->>API: POST /tenants {orgName, plano}
    API->>DB: cria tenant + subscription(trial) + owner(ADMIN)
    API->>EB: TenantCriado
    API-->>U: 201 + token
    U->>API: POST /tenants/{id}/invites {emails, role}
    API->>DB: cria invite (token, expira 7d)
    API->>EB: UsuarioConvidado
    EB->>MAIL: envia convite
```
