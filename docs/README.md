# LicitaMais AI — Documentação Técnica

> **Release atual: [v1.0.0](../CHANGELOG.md)** — Plataforma SaaS B2B de Inteligência Artificial para monitoramento, análise e automação de oportunidades em licitações públicas brasileiras, com dados do **Portal Nacional de Contratações Públicas (PNCP)**.

Esta documentação é a **base de implementação** para uma equipe de engenharia sênior. Foi escrita seguindo DDD, Clean Architecture, SOLID, CQRS e padrão C4 para diagramas.

O histórico de mudanças de produto/código está em [`CHANGELOG.md`](../CHANGELOG.md).

---

## Stack de Referência

| Camada | Tecnologia |
|---|---|
| Runtime/Framework | NestJS 11 + TypeScript 5.x (Node 22 LTS) |
| Banco relacional | PostgreSQL 16 (+ partitioning, RLS) |
| Cache / Filas | Redis 7 + BullMQ |
| Filas de trabalho | BullMQ (workers dedicados) |
| Object Storage | MinIO (S3-compatible) |
| Banco vetorial | Qdrant |
| LLM Gateway | OpenRouter (GPT / Claude / Gemini) |
| Observabilidade | OpenTelemetry, Prometheus, Grafana, Loki |
| Containerização | Docker / Docker Compose (dev) e Kubernetes (prod) |
| CI/CD | GitHub Actions + Blue/Green |

---

## Índice da Documentação

| # | Documento | Conteúdo |
|---|---|---|
| 01 | [PRD](./01-prd.md) | Visão, problema, personas, métricas, roadmaps |
| 02 | [Arquitetura Geral](./02-arquitetura.md) | C4 (Context, Container, Component), Event Flow, Sequence |
| 03 | [Multi-Tenant](./03-multi-tenant.md) | Isolamento, segurança, estratégia de banco |
| 04 | [Módulos Funcionais](./04-modulos-funcionais.md) | Auth, Tenant, PNCP Wrapper, Scheduler, Licitações, Alertas, IA, RAG, Chat, Dashboard, Billing |
| 05 | [Requisitos Não Funcionais](./05-requisitos-nao-funcionais.md) | Performance, escalabilidade, segurança, observabilidade, infra |
| 06 | [Banco de Dados](./06-banco-de-dados.md) | Modelo ER, entidades, índices, particionamento |
| 07 | [Event-Driven Architecture](./07-event-driven.md) | Eventos, contratos, outbox, consumidores |
| 08 | [Estrutura de Código](./08-estrutura-codigo.md) | DDD, Clean Architecture, CQRS, Repository Pattern |
| 09 | [API REST](./09-api-rest.md) | Endpoints, DTOs, casos de uso, responses, Swagger |
| 10 | [Banco Vetorial & IA](./10-banco-vetorial-ia.md) | Qdrant (collections, hybrid search) + OpenRouter |
| 11 | [Infraestrutura](./11-infra-docker.md) | Docker Compose (dev), Dockerfile, Kubernetes, Blue/Green |
| 12 | [Rebuild & ops locais](./12-rebuild-ops.md) | Script `ops/rebuild.sh`, portas, health, checklist |
| 13 | [MCP-WEB](./13-mcp-web.md) | Servidor MCP no Next.js (`/api/mcp`), auth e tools |
| — | [Spec: rebuild](./specs/rebuild.md) | Contrato CLI e critérios de aceite do rebuild |
| — | [Spec: sync keywords PNCP](./specs/pncp-keywords-sync.md) | Keywords → worker PNCP → Qdrant/RAG |

---

## Como ler

1. Comece pelo **PRD** para entender o negócio.
2. Veja a **Arquitetura Geral** para o panorama técnico.
3. Aprofunde em **Multi-Tenant** e **Banco de Dados** — são as decisões estruturais.
4. Use os **Módulos Funcionais** e a **API REST** como guia de implementação.

> Diagramas usam **Mermaid** e renderizam diretamente no GitHub/VS Code.
