# 07 — Event-Driven Architecture

## 7.1 Princípios

- **Domain Events** desacoplam módulos: o produtor não conhece os consumidores.
- **Outbox Pattern**: o evento é gravado na mesma transação da mudança de estado, garantindo consistência (nunca "salvou no DB mas não publicou").
- **Transporte**: BullMQ (filas por consumidor) e/ou Redis Streams (fan-out). Cada evento vira jobs nas filas dos consumidores interessados.
- **Idempotência**: todo consumidor é idempotente (event_id + dedup) — entrega *at-least-once*.
- **Versionamento de evento**: campo `version` no envelope; mudanças retrocompatíveis.

```mermaid
flowchart LR
    subgraph TX[Transação atômica]
        A[Mudança de estado no DB] --> B[(outbox_events)]
    end
    B --> D[Outbox Dispatcher poll]
    D --> R[(Redis / BullMQ)]
    R --> C1[Consumidor IA]
    R --> C2[Consumidor Alertas]
    R --> C3[Consumidor RAG]
    R --> C4[Consumidor Dashboard projeções]
    R --> C5[Consumidor Notificações]
```

---

## 7.2 Envelope de Evento (contrato)

```typescript
interface DomainEvent<T = unknown> {
  id: string;            // UUID único do evento (idempotência)
  type: string;          // ex.: "licitacao.criada"
  version: number;       // ex.: 1
  occurredAt: string;    // ISO-8601
  tenantId: string | null;
  aggregateId: string;   // id da entidade
  correlationId: string; // rastreio entre eventos
  causationId?: string;  // evento que causou este
  payload: T;
}
```

---

## 7.3 Catálogo de Eventos

| Evento | `type` | Produtor | Consumidores | Payload (resumo) |
|---|---|---|---|---|
| **LicitaçãoCriada** | `licitacao.criada` | PNCP Sync | IA, Alertas, RAG, Dashboard | `{licitacaoId, pncpId, objeto, valor, uf, ...}` |
| **LicitaçãoAtualizada** | `licitacao.atualizada` | PNCP Sync | IA (reavalia), Alertas, Dashboard | `{licitacaoId, changedFields[]}` |
| **DocumentoIndexado** | `documento.indexado` | RAG Worker | Chat, Dashboard | `{documentoId, licitacaoId, chunks, pages}` |
| **ResumoGerado** | `resumo.gerado` | IA Worker | Alertas, Dashboard | `{licitacaoId, risco, categorias[]}` |
| **AlertaDisparado** | `alerta.disparado` | Alert Engine | Notificações, Dashboard | `{alertRuleId, licitacaoId, channels[]}` |
| **TenantCriado** | `tenant.criado` | Tenant | Billing, Dashboard, E-mail | `{tenantId, ownerId, plano}` |
| **UsuarioConvidado** | `usuario.convidado` | Tenant | E-mail | `{tenantId, email, role, inviteToken}` |
| **PagamentoAprovado** | `pagamento.aprovado` | Billing | Tenant (libera limites), Dashboard, E-mail | `{tenantId, subscriptionId, plano}` |

---

## 7.4 Fluxos por Evento

### LicitaçãoCriada → cadeia completa
```mermaid
flowchart LR
    LC[LicitacaoCriada] --> IA[IA: resumo/classificação/risco]
    LC --> RAG[RAG: baixa+indexa documentos]
    LC --> AL[Alertas: matching]
    LC --> DSH[Dashboard: incrementa contadores]
    IA --> RG[ResumoGerado]
    RAG --> DI[DocumentoIndexado]
    RG --> AL2[Alertas: re-matching c/ risco/categoria]
    AL --> AD[AlertaDisparado]
    AL2 --> AD
    AD --> NT[Notificações multicanal]
```

### PagamentoAprovado
```mermaid
flowchart LR
    PA[PagamentoAprovado] --> SUB[Atualiza subscription/limites]
    PA --> DSH[Dashboard: receita]
    PA --> ML[E-mail: recibo/boas-vindas]
```

---

## 7.5 Garantias Operacionais

| Aspecto | Estratégia |
|---|---|
| Entrega | At-least-once (consumidores idempotentes) |
| Ordenação | Por `aggregateId` quando necessário (partition key) |
| Falhas | Retry com backoff → DLQ após N tentativas |
| Reprocessamento | Replay a partir do outbox / DLQ |
| Rastreabilidade | `correlationId`/`causationId` + spans OTel |
| Limpeza | `outbox_events` publicados são arquivados/purgados por job |

---

## 7.6 Outbox Dispatcher (pseudo-implementação)

```typescript
// roda como worker dedicado, intervalo curto (ex.: 500ms) com SKIP LOCKED
async function dispatchOutbox() {
  const batch = await db.query(`
    SELECT * FROM outbox_events
    WHERE status = 'PENDING'
    ORDER BY created_at
    FOR UPDATE SKIP LOCKED
    LIMIT 100
  `);
  for (const ev of batch) {
    try {
      await bus.publish(ev.event_type, toEnvelope(ev)); // enfileira nos consumidores
      await db.markPublished(ev.id);
    } catch (e) {
      await db.markFailedWithRetry(ev.id, e);
    }
  }
}
```
