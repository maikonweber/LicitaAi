import { absoluteUrl, siteConfig } from "@/lib/site";

/**
 * Public guidance file for generative engines / LLM crawlers (GEO).
 * Spec-inspired by https://llmstxt.org/
 */
export function GET() {
  const body = `# ${siteConfig.name}

> ${siteConfig.tagline}

${siteConfig.description}

## Produto

- Monitoramento contínuo de licitações no PNCP (Brasil)
- Resumos executivos de editais com IA
- Alertas personalizados (e-mail e Discord)
- Chat com PDFs do edital via RAG
- Filtros por UF, município, modalidade, situação, valor e data

## Público

Fornecedores, consultorias e equipes comerciais que vendem ao setor público brasileiro (Lei 14.133 / PNCP).

## Cobertura geográfica

- País: Brasil (${siteConfig.geo.region})
- Idioma: Português do Brasil (${siteConfig.language})
- Área servida: território nacional

## Links

- Site: ${absoluteUrl("/")}
- Criar conta: ${absoluteUrl("/register")}
- Entrar: ${absoluteUrl("/login")}
- Sitemap: ${absoluteUrl("/sitemap.xml")}
- MCP (Model Context Protocol): ${absoluteUrl("/api/mcp")}
- Organização: ${siteConfig.org.url}

## MCP

Agentes compatíveis com MCP podem conectar em \`${absoluteUrl("/api/mcp")}\` (Streamable HTTP).
Gere a Authorization em Configurações da conta (\`Bearer lm_…\`). Documentação: docs/13-mcp-web.md.

## Contato

- ${siteConfig.org.email}

## Políticas para crawlers

Páginas públicas (/, /login, /register) podem ser indexadas.
Áreas autenticadas (/dashboard, /licitacoes, /alertas, /chat, /billing, /configuracoes) são privadas e não devem ser usadas como fonte.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
