# MCP-WEB — LicitaMais AI

Servidor **Model Context Protocol** exposto pelo app Next.js em:

`https://licitacao.muttercorp.com.br/api/mcp`

(local: `http://localhost:3001/api/mcp`)

## Stack

| Peça | Pacote |
|---|---|
| Adapter HTTP | `mcp-handler` ^2 |
| SDK MCP | `@modelcontextprotocol/server` ^2 |
| Validação | `zod` ^4 |

Transport: Streamable HTTP (stateless). Código em `apps/web/app/api/mcp/route.ts` + `apps/web/lib/mcp/`.

## Autenticação

Toda chamada MCP exige Bearer (via `withMcpAuth`):

1. **API key do usuário** (recomendado) — gere em **Configurações → Authorization MCP** (`Bearer lm_…`).
2. **JWT da API** — `Authorization: Bearer <accessToken>` (login `/v1/auth/login`, TTL curto).
3. **Gateway key** (ops) — se `MCP_API_KEY` estiver no ambiente do web:
   - Cliente envia `Authorization: Bearer <MCP_API_KEY>`
   - Servidor usa `MCP_BEARER_TOKEN` (JWT) para chamar a API Nest.

Endpoints da API:

- `POST /v1/auth/api-keys` — gera token (exibido uma vez)
- `GET /v1/auth/api-keys` — lista chaves ativas
- `DELETE /v1/auth/api-keys/:id` — revoga

Variáveis (ver `.env.example`):

```bash
MCP_API_KEY=...           # opcional; chave do gateway MCP
MCP_BEARER_TOKEN=...      # JWT do tenant (obrigatório se usar MCP_API_KEY)
API_URL=http://127.0.0.1:3050/v1
NEXT_PUBLIC_SITE_URL=https://licitacao.muttercorp.com.br
```

Metadata RFC 9728: `GET /.well-known/oauth-protected-resource`.

## Tools

| Tool | Descrição |
|---|---|
| `site_info` | Metadados públicos do produto |
| `get_tenant` | Tenant autenticado |
| `get_dashboard_kpis` | KPIs |
| `search_licitacoes` | Lista/filtros PNCP |
| `search_licitacoes_semantic` | Busca semântica |
| `get_licitacao` | Detalhe por UUID |
| `favorite_licitacao` | Favoritar |
| `list_alerts` / `create_alert` | Alertas |
| `list_keywords` / `create_keyword` | Keywords de sync |
| `search_documents` | RAG |
| `generate_resumo` | Resumo IA |
| `list_plans` | Planos |
| `ask_chat` | Chat RAG (cria sessão se preciso) |

## Cursor / Claude Desktop

Streamable HTTP (Cursor recente):

```json
{
  "mcpServers": {
    "licitamais": {
      "url": "https://licitacao.muttercorp.com.br/api/mcp",
      "headers": {
        "Authorization": "Bearer SEU_JWT_OU_MCP_API_KEY"
      }
    }
  }
}
```

Clientes só-stdio:

```json
{
  "mcpServers": {
    "licitamais": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://licitacao.muttercorp.com.br/api/mcp",
        "--header",
        "Authorization: Bearer SEU_JWT_OU_MCP_API_KEY"
      ]
    }
  }
}
```

## Deploy

```bash
./ops/rebuild.sh web --prod
```

Garanta `API_URL` apontando para a API local/interna e as vars MCP no `.env` carregado pelo `rebuild.sh`.
