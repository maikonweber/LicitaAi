# 12 — Rebuild & operações locais

Guia operacional para **compilar e reiniciar** a API NestJS e o frontend Next.js em desenvolvimento/homologação nesta máquina.

## Script oficial

```bash
./ops/rebuild.sh                 # build nest + restart api/web/worker/scheduler
./ops/rebuild.sh api             # só API
./ops/rebuild.sh web             # restart web (dev)
./ops/rebuild.sh worker          # worker BullMQ (sync PNCP, RAG, …)
./ops/rebuild.sh scheduler       # jobs repetíveis (lm-sync a cada 5 min)
./ops/rebuild.sh web --prod      # next build + restart web
./ops/rebuild.sh nest            # api + worker + scheduler
./ops/rebuild.sh all --no-restart
./ops/rebuild.sh all --prod      # inclui next build de produção
./ops/rebuild.sh restart         # reinicia sem rebuild
./ops/rebuild.sh status          # portas / health / pidfiles
```

### Sync PNCP por keywords

1. Cadastre palavras-chave em `/licitacoes` (API `POST /v1/keywords`).
2. Suba worker + scheduler (`./ops/rebuild.sh worker` e `scheduler`, ou `all`).
3. Dispare sync: botão **Sincronizar agora** ou `POST /v1/admin/sync/licitacoes`.
4. Sem keywords ativas o sync é no-op (banco não cresce sem demanda).
5. Envs: `PNCP_SYNC_DAYS`, `PNCP_MODALIDADES`, `PNCP_PAGE_SIZE`, `KEYWORDS_MAX_PER_TENANT`.
6. Se o PNCP estiver fora (504/429), use `PNCP_FIXTURE_FILE=ops/fixtures/pncp-publicacao-sample.json` só para validar o pipeline; remova depois.

Ver [specs/pncp-keywords-sync.md](./specs/pncp-keywords-sync.md).

> Por padrão o rebuild **não** roda `next build` (há páginas que quebram no prerender com `NODE_ENV=development`). O restart local usa `next dev`. Use `--prod` quando quiser o artifact de produção.

Atalho npm:

```bash
npm run rebuild
npm run rebuild -- api
npm run rebuild -- status
```

## Portas padrão (dev MutterCorp)

| Serviço | Porta | Entry |
|---|---|---|
| API Nest | `3050` | `dist/apps/api/apps/api/src/main.js` |
| Web Next | `3001` | `npm run dev:web` |
| API pública (proxy) | `https://api-licitacao.muttercorp.com.br/v1` | → `3050` |
| Web pública | `https://licitacao.muttercorp.com.br` | → `3001` |

Overrides: `API_PORT`, `WEB_PORT`, `API_URL`, `NEXT_PUBLIC_API_URL`.

## Frontend via domínio (nginx → `next dev`)

Next.js 16 bloqueia recursos de desenvolvimento cross-origin. Se o site é acessado por
`https://licitacao.muttercorp.com.br` apontando para `next dev` em `:3001`, configure:

```ts
// apps/web/next.config.ts
allowedDevOrigins: ["licitacao.muttercorp.com.br"],
```

Sem isso o React **não hidrata**, o botão de login não dispara `fetch`, e o formulário
antigo fazia navegação nativa (senha na URL / reload).

## Prefixo da API

Rotas REST ficam em **`/v1/...`** (global prefix). Não existe `/v1/v1/...`.

Exemplos:

- `POST /v1/auth/login`
- `POST /v1/auth/register`
- Swagger: `http://127.0.0.1:3050/docs`

O BFF Next (`apps/web/app/api/auth/*`) chama `${API_URL}/auth/login` com `API_URL=http://127.0.0.1:3050/v1`.

## Logs e PIDs

| Path | Conteúdo |
|---|---|
| `ops/.run/api.pid` / `web.pid` | Último PID iniciado pelo script |
| `ops/.run/logs/api.log` | stdout/stderr da API |
| `ops/.run/logs/web.log` | stdout/stderr do Next |

## Checklist pós-rebuild

1. `./ops/rebuild.sh status` — docs e `/login` em 200  
2. `curl -X POST http://127.0.0.1:3050/v1/auth/login -H 'Content-Type: application/json' -d '{"email":"...","password":"..."}'`  
3. Login no browser em `/login` — Network deve mostrar **`POST /api/auth/login`**, nunca `GET /login?password=...`

## Specs relacionadas

Ver [specs/rebuild.md](./specs/rebuild.md) para critérios de aceite e contrato do script.
