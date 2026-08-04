# Changelog

Todas as mudanças relevantes do **LicitaMais AI** são documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e o projeto usa [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [1.0.0] — 2026-08-04

Primeira release estável da plataforma SaaS de monitoramento e análise de licitações públicas (PNCP).

### Added

- **Alertas Discord**: cadastro de webhook por tenant e canal `DISCORD` nas regras de alerta; dispatch no worker com matching por keywords/UF.
- **Download de documentos**: botão Baixar na ficha da licitação; proxy autenticado `GET /documents/remote-download` para PDFs do PNCP; download de arquivos no storage `GET /documents/:id/download`.
- **Filtros de licitações**: objeto, UF, município, modalidade, situação, faixa de valor e período de publicação.
- **Palavras-chave de monitoramento**: CRUD por tenant para orientar o sync PNCP.
- **Arquivos PNCP**: listagem/merge de editais oficiais na detalhe da licitação; indexação RAG em lote.
- **Landing / marketing**: página pública, SEO (`sitemap`, `robots`, Open Graph).
- **Ops**: script `ops/rebuild.sh` para build/restart de API, web (standalone), worker e scheduler.
- **Infra**: migrations TypeORM, seed de planos com canal Discord, suporte MinIO/GCS signed URLs.

### Changed

- Worker de alertas deixa de ser stub e envia mensagens Discord quando há match.
- Outbox encaminha eventos de licitação também para a fila de alertas.
- URLs de arquivos PNCP normalizadas para o host `pncp-api`.
- Planos (seed) incluem `DISCORD` nos canais permitidos.

### Fixed

- Download cross-origin do edital no navegador (proxy pela API).
- Query `uf` única não quebrava mais a busca (`uf.map is not a function`).
- Restart do frontend em modo standalone para evitar 502 após queda do `next dev`.

### Security

- Proxy de download remoto restrito a URLs HTTPS oficiais do PNCP (`pncp.gov.br` / treina).

## [0.1.0] — 2026-08

Bootstrap do monorepo NestJS (API + Worker + Scheduler), frontend Next.js, auth, billing Stripe, RAG/chat e sync PNCP inicial.

[1.0.0]: https://github.com/maikonweber/LicitaAi/releases/tag/v1.0.0
[0.1.0]: https://github.com/maikonweber/LicitaAi/commits/main
