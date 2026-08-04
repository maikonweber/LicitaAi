# Spec — Script de rebuild (`ops/rebuild.sh`)

## Objetivo

Padronizar build + restart da stack LicitaAi (API Nest + Web Next) em ambiente local/VPS de desenvolvimento, reduzindo erros de porta, entrypoint e prefixo `/v1`.

## Escopo

**In**

- Compilar Nest (`api`, `worker`, `scheduler`) e/ou Next (`apps/web`)
- Reiniciar processos locais nas portas configuráveis
- Expor status/health e logs em `ops/.run/`

**Out**

- Deploy Kubernetes / Blue-Green
- Provisionamento de banco (`ops/provision-remote-db.sh`)
- CI/CD GitHub Actions

## Interface CLI

| Comando | Comportamento |
|---|---|
| `./ops/rebuild.sh` / `all` | `npm run build` + restart API + web (dev) |
| `api` | `npm run build:api` + restart API |
| `web` | restart web (dev); com `--prod` também `next build` |
| `nest` | `npm run build` + restart API |
| `restart` | Só restart |
| `status` | Portas, entry, health HTTP |
| `--no-restart` | Só build Nest |
| `--prod` | Inclui `next build` (NODE_ENV=production no passo) |
| `-h` / `--help` | Uso |

Exit codes: `0` ok · `1` falha de build/start · `2` argumento inválido.

## Contrato de runtime

1. **API entry** (primeiro existente):  
   `dist/apps/api/apps/api/src/main.js` → fallback `dist/apps/api/main.js`
2. **API listen**: `PORT` (default `3050`), prefixo global `API_PREFIX` (default `v1`)
3. **Web**: `next dev -p WEB_PORT` (default `3001`) com `API_URL` apontando para a API local
4. Kill seguro por **PID da porta** (`ss`), nunca `pkill` por substring do comando atual
5. Ready: HTTP 200 em `/docs` (API) e `/login` (web), timeout ~40s

## Critérios de aceite

- [ ] `./ops/rebuild.sh api` sobe API e `POST /v1/auth/login` responde (não 404 de rota)
- [ ] `./ops/rebuild.sh web` sobe Next e `/login` carrega
- [ ] `./ops/rebuild.sh status` lista listeners e health
- [ ] Logs em `ops/.run/logs/*.log` após restart
- [ ] Login no browser dispara `POST /api/auth/login` (form com `method="post"`)
- [ ] Documentação indexada em `docs/README.md` (§12)

## Segurança (login web)

- Form de login **deve** declarar `method="post"` para não vazar senha na query string se a hidratação React falhar
- Não pré-preencher senha a partir da URL; e-mail opcional via `?email=`

## Dependências

- Node 22+, npm workspaces
- `.env` na raiz (DATABASE_*, JWT_*, Redis, etc.)
- Infra: Postgres / Redis acessíveis conforme `.env`
