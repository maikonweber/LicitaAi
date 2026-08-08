import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { verifyMcpToken } from "@/lib/mcp/auth";
import { registerLicitaMaisTools } from "@/lib/mcp/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mcpHandler = createMcpHandler(
  (server) => {
    registerLicitaMaisTools(server);
  },
  {
    serverInfo: {
      name: "licitamais-mcp-web",
      version: "1.0.0",
    },
    instructions:
      "Servidor MCP do LicitaMais AI. Use search_licitacoes / get_licitacao para PNCP, " +
      "list_alerts / create_alert para alertas, search_documents e ask_chat para RAG. " +
      "Autentique com Authorization: Bearer <JWT da API> ou MCP_API_KEY (+ MCP_BEARER_TOKEN no servidor).",
  },
);

const handler = withMcpAuth(mcpHandler, verifyMcpToken, {
  required: true,
  resourceMetadataPath: "/.well-known/oauth-protected-resource",
  resourceUrl: process.env.NEXT_PUBLIC_SITE_URL
    ? `${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/api/mcp`
    : undefined,
});

export { handler as GET, handler as POST, handler as DELETE };

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, mcp-protocol-version, mcp-session-id, Accept",
      "Access-Control-Max-Age": "86400",
    },
  });
}
