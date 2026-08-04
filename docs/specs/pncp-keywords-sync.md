# Spec — Sync PNCP por palavras-chave + RAG

## Objetivo

Crescer o catálogo de licitações sob demanda: cada tenant cadastra keywords; o worker consulta o PNCP por janela de datas/modalidade e **persiste só matches**.

## Contrato

| Peça | Detalhe |
|---|---|
| Tabela | `tenant_keywords` (`keyword`, `uf?`, `active`) |
| API | `GET/POST/PATCH/DELETE /v1/keywords` |
| Sync manual | `POST /v1/admin/sync/licitacoes` (ADMIN+) |
| Fila | BullMQ `lm-sync` (scheduler a cada 5 min) |
| Match | `normalize(objeto)` contém `keyword_normalized`; UF opcional |
| Embed | `LicitacaoIndexerService` → collection Qdrant `licitacoes` (best-effort) |

## Env

- `PNCP_SYNC_DAYS` (default 3)
- `PNCP_MODALIDADES` (default `6,8,5`)
- `PNCP_PAGE_SIZE` (default 50)
- `KEYWORDS_MAX_PER_TENANT` (default 10)
- `PNCP_FIXTURE_FILE` (opcional) — JSON local no formato PNCP quando a API pública estiver indisponível (504/429)

## Aceite

- [x] Sem keywords ativas → sync no-op
- [x] Com keyword → upsert + busca `/v1/licitacoes?q=` retorna itens
- [x] Collection Qdrant `licitacoes` criada após primeiro index
- [x] UI em `/licitacoes` permite CRUD de keywords e sync admin
