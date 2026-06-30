# 08 — Estrutura de Código (DDD + Clean Architecture + CQRS)

## 8.1 Camadas (Clean Architecture)

```mermaid
flowchart TD
    I[Interface - Controllers/DTOs/Presenters] --> A[Application - Use Cases / CQRS Handlers]
    A --> D[Domain - Entities / VOs / Domain Services / Events]
    A --> P[Ports - Interfaces de Repositório/Gateways]
    INF[Infrastructure - Repos/ORM/Clients/Adapters] --> P
    I -.depende de.-> A
    INF -.implementa.-> P
    D -.não depende de nada externo.-> D
```

**Regra de dependência**: as setas de dependência apontam para dentro. `domain` não importa nada de `infrastructure`/`nestjs`. A aplicação depende de **ports** (interfaces), e a infraestrutura as implementa (Dependency Inversion / SOLID-D).

---

## 8.2 Monorepo (Nx/Turborepo)

```
licitamais-ai/
├── apps/
│   ├── api/                 # processo HTTP (NestJS)
│   ├── worker/              # processadores BullMQ (sync, rag, ia, alertas, notif)
│   ├── scheduler/           # repeatable jobs
│   └── web/                 # frontend (Next.js)
├── libs/
│   ├── shared-kernel/       # VOs comuns, Result, DomainEvent, errors
│   ├── contracts/           # DTOs/eventos compartilhados (API <-> Web)
│   └── config/              # config tipada (zod), env
├── docker/                  # Dockerfiles, compose
├── k8s/                     # manifests / helm
├── docs/                    # esta documentação
└── package.json
```

---

## 8.3 Estrutura interna de um módulo (ex.: `licitacoes`)

Cada bounded context segue o mesmo desenho:

```
apps/api/src/modules/licitacoes/
├── domain/
│   ├── entities/
│   │   ├── licitacao.entity.ts
│   │   └── item.entity.ts
│   ├── value-objects/
│   │   ├── valor-estimado.vo.ts
│   │   └── cnae.vo.ts
│   ├── events/
│   │   ├── licitacao-criada.event.ts
│   │   └── licitacao-atualizada.event.ts
│   ├── repositories/                 # PORTS (interfaces)
│   │   └── licitacao.repository.ts
│   └── services/
│       └── licitacao-matching.service.ts
├── application/
│   ├── commands/
│   │   ├── favoritar-licitacao/
│   │   │   ├── favoritar-licitacao.command.ts
│   │   │   └── favoritar-licitacao.handler.ts
│   ├── queries/
│   │   ├── buscar-licitacoes/
│   │   │   ├── buscar-licitacoes.query.ts
│   │   │   └── buscar-licitacoes.handler.ts
│   │   └── obter-licitacao/
│   └── ports/
│       └── search.port.ts            # ex.: busca semântica
├── infrastructure/
│   ├── persistence/
│   │   ├── licitacao.orm-entity.ts   # TypeORM/Prisma
│   │   ├── licitacao.repository.impl.ts
│   │   └── licitacao.mapper.ts
│   └── search/
│       └── qdrant-search.adapter.ts
├── interface/
│   ├── controllers/
│   │   └── licitacoes.controller.ts
│   ├── dtos/
│   │   ├── buscar-licitacoes.dto.ts
│   │   └── licitacao.response.ts
│   └── presenters/
└── licitacoes.module.ts
```

---

## 8.4 CQRS (NestJS `@nestjs/cqrs`)

- **Commands** mudam estado; retornam pouco (id/void). Ex.: `FavoritarLicitacaoCommand`.
- **Queries** leem (read models otimizados); não mudam estado. Ex.: `BuscarLicitacoesQuery`.
- **Events** disparados pelo domínio, publicados via outbox.

```typescript
// application/queries/buscar-licitacoes/buscar-licitacoes.handler.ts
@QueryHandler(BuscarLicitacoesQuery)
export class BuscarLicitacoesHandler
  implements IQueryHandler<BuscarLicitacoesQuery> {
  constructor(
    @Inject(LICITACAO_READ_REPO)
    private readonly repo: LicitacaoReadRepository,
  ) {}

  async execute(q: BuscarLicitacoesQuery): Promise<PaginatedResult<LicitacaoDto>> {
    return this.repo.search(q.tenantId, q.criteria, q.pagination);
  }
}
```

```typescript
// domain/repositories/licitacao.repository.ts  (PORT)
export interface LicitacaoRepository {
  findById(tenantId: string, id: string): Promise<Licitacao | null>;
  upsert(licitacao: Licitacao): Promise<void>;
}
export const LICITACAO_REPO = Symbol('LICITACAO_REPO');
```

```typescript
// infrastructure/persistence/licitacao.repository.impl.ts (ADAPTER)
@Injectable()
export class LicitacaoRepositoryImpl implements LicitacaoRepository {
  // implementa a port usando ORM; mapeia ORM-entity <-> domain entity
}
```

---

## 8.5 Repository Pattern + Mappers
- `domain.entity` é puro (regras + invariantes). `orm-entity` é detalhe de persistência.
- `mapper` converte entre os dois. Isola o domínio de mudanças no ORM/banco.
- Repositórios expostos como **ports** (Symbol token) e injetados via DI.

---

## 8.6 Shared Kernel
- `Result<T, E>` para erros sem exceções de fluxo.
- `Entity`, `AggregateRoot`, `ValueObject` base classes.
- `DomainEvent`, `UniqueId`.
- Erros de domínio tipados (`DomainError`, `NotFoundError`, `ForbiddenError`).

---

## 8.7 Convenções SOLID aplicadas
- **S**: cada handler/use case faz uma coisa.
- **O**: novos canais de alerta/gateways de pagamento via Strategy, sem alterar o core.
- **L**: implementações de port substituíveis (ex.: mock em testes).
- **I**: ports pequenas e específicas (`SearchPort`, `EmbeddingPort`).
- **D**: aplicação depende de abstrações; infra implementa.

---

## 8.8 Testes
```
test/
├── unit/          # domínio + handlers (rápidos, sem I/O)
├── integration/   # repos contra Postgres/Redis (testcontainers)
└── e2e/           # API completa (supertest)
```
- Cobertura mínima: 80% no domínio/aplicação.
- Testcontainers para Postgres, Redis, Qdrant, MinIO.
