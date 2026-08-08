import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { siteConfig } from "@/lib/site";
import {
  buildQuery,
  errorResult,
  jsonResult,
  mcpApiRequest,
  requireAccessToken,
} from "./api-client";

const ALERT_CHANNELS = ["EMAIL", "DISCORD", "WHATSAPP", "TELEGRAM", "PUSH"] as const;

export function registerLicitaMaisTools(server: McpServer) {
  server.registerTool(
    "site_info",
    {
      title: "Informações do site",
      description: "Retorna metadados públicos do LicitaMais AI (nome, URL, descrição, cobertura).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () =>
      jsonResult({
        name: siteConfig.name,
        url: siteConfig.url,
        tagline: siteConfig.tagline,
        description: siteConfig.description,
        locale: siteConfig.locale,
        country: siteConfig.country,
        mcpEndpoint: `${siteConfig.url}/api/mcp`,
        org: siteConfig.org,
      }),
  );

  server.registerTool(
    "get_tenant",
    {
      title: "Tenant atual",
      description: "Retorna o tenant autenticado (organização) associado ao token.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (_args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest("/tenants/me", token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_dashboard_kpis",
    {
      title: "KPIs do dashboard",
      description: "Indicadores do tenant: licitações monitoradas, alertas, PDFs indexados, uso de IA.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (_args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest("/dashboard/kpis", token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "search_licitacoes",
    {
      title: "Buscar licitações",
      description:
        "Lista licitações do PNCP com filtros (texto, UF, município, modalidade, situação, valor, datas).",
      inputSchema: z.object({
        q: z.string().optional().describe("Busca no objeto da licitação"),
        uf: z.array(z.string().length(2)).optional().describe("UFs, ex: [\"SP\",\"RJ\"]"),
        municipio: z.string().optional(),
        modalidade: z.string().optional().describe("Ex: Pregão"),
        situacao: z.string().optional().describe("Ex: Divulgada no PNCP"),
        valorMin: z.number().optional(),
        valorMax: z.number().optional(),
        publicadaDe: z.string().optional().describe("YYYY-MM-DD"),
        publicadaAte: z.string().optional().describe("YYYY-MM-DD"),
        cursor: z.string().optional(),
        limit: z.number().int().min(1).max(100).optional().describe("Padrão 20"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const qs = buildQuery({
          q: args.q,
          uf: args.uf,
          municipio: args.municipio,
          modalidade: args.modalidade,
          situacao: args.situacao,
          valorMin: args.valorMin,
          valorMax: args.valorMax,
          publicadaDe: args.publicadaDe,
          publicadaAte: args.publicadaAte,
          cursor: args.cursor,
          limit: args.limit,
        });
        const data = await mcpApiRequest(`/licitacoes${qs}`, token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "search_licitacoes_semantic",
    {
      title: "Busca semântica de licitações",
      description: "Busca semântica/vetorial de licitações por pergunta ou descrição de oportunidade.",
      inputSchema: z.object({
        q: z.string().min(1).describe("Consulta em linguagem natural"),
        uf: z.array(z.string().length(2)).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const qs = buildQuery({ q: args.q, uf: args.uf, limit: args.limit });
        const data = await mcpApiRequest(`/licitacoes/search${qs}`, token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_licitacao",
    {
      title: "Detalhe da licitação",
      description: "Obtém uma licitação por ID interno (UUID), incluindo órgãos, itens e documentos.",
      inputSchema: z.object({
        id: z.string().uuid().describe("ID da licitação"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest(`/licitacoes/${args.id}`, token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "favorite_licitacao",
    {
      title: "Favoritar licitação",
      description: "Marca uma licitação como favorita no tenant autenticado.",
      inputSchema: z.object({
        id: z.string().uuid(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        await mcpApiRequest(`/licitacoes/${args.id}/favorite`, token, { method: "POST" });
        return jsonResult({ success: true, id: args.id });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "list_alerts",
    {
      title: "Listar alertas",
      description: "Lista regras de alerta do tenant.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (_args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest("/alerts", token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "create_alert",
    {
      title: "Criar alerta",
      description: "Cria regra de alerta com critérios (keywords, UF, etc.) e canais (EMAIL, DISCORD, ...).",
      inputSchema: z.object({
        name: z.string().min(1),
        keywords: z.array(z.string()).optional().describe("Palavras-chave no critério"),
        uf: z.array(z.string().length(2)).optional(),
        channels: z
          .array(z.enum(ALERT_CHANNELS))
          .min(1)
          .describe("Canais de notificação"),
        mode: z.string().optional().describe("Ex: REALTIME"),
        criteria: z.record(z.string(), z.unknown()).optional().describe("Critérios extras mesclados"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const criteria: Record<string, unknown> = { ...(args.criteria ?? {}) };
        if (args.keywords?.length) criteria.keywords = args.keywords;
        if (args.uf?.length) criteria.uf = args.uf;
        const data = await mcpApiRequest("/alerts", token, {
          method: "POST",
          body: {
            name: args.name,
            criteria,
            channels: args.channels,
            mode: args.mode ?? "REALTIME",
          },
        });
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "list_keywords",
    {
      title: "Listar palavras-chave",
      description: "Lista keywords de monitoramento PNCP do tenant.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (_args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest("/keywords", token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "create_keyword",
    {
      title: "Criar palavra-chave",
      description: "Cadastra keyword de sync PNCP (opcionalmente restrita a uma UF).",
      inputSchema: z.object({
        keyword: z.string().min(2).max(80),
        uf: z.string().length(2).optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest("/keywords", token, {
          method: "POST",
          body: { keyword: args.keyword, uf: args.uf },
        });
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "search_documents",
    {
      title: "Buscar em documentos",
      description: "Busca semântica (RAG) em documentos indexados; opcionalmente filtrada por licitação.",
      inputSchema: z.object({
        q: z.string().min(1),
        licitacaoId: z.string().uuid().optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const qs = buildQuery({ q: args.q, licitacaoId: args.licitacaoId });
        const data = await mcpApiRequest(`/documents/search${qs}`, token);
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "generate_resumo",
    {
      title: "Gerar resumo de edital",
      description: "Gera resumo executivo com IA para uma licitação (prazos, valor, exigências, risco).",
      inputSchema: z.object({
        licitacaoId: z.string().uuid(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest(`/ai/licitacoes/${args.licitacaoId}/resumo`, token, {
          method: "POST",
        });
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "list_plans",
    {
      title: "Listar planos",
      description: "Lista planos de billing disponíveis.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (_args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        const data = await mcpApiRequest("/billing/plans", token, { skipAuth: true });
        return jsonResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "ask_chat",
    {
      title: "Perguntar ao chat RAG",
      description:
        "Cria (ou reutiliza) uma sessão de chat e pergunta sobre documentos indexados / licitação.",
      inputSchema: z.object({
        question: z.string().min(1),
        licitacaoId: z.string().uuid().optional(),
        sessionId: z.string().uuid().optional().describe("Se omitido, cria nova sessão"),
        title: z.string().optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (args, ctx) => {
      try {
        const token = requireAccessToken(ctx);
        let sessionId = args.sessionId;
        if (!sessionId) {
          const session = await mcpApiRequest<{ id: string }>("/chat/sessions", token, {
            method: "POST",
            body: { licitacaoId: args.licitacaoId, title: args.title },
          });
          sessionId = session.id;
        }
        const answer = await mcpApiRequest(`/chat/sessions/${sessionId}/messages`, token, {
          method: "POST",
          body: { question: args.question },
        });
        return jsonResult({ sessionId, ...((answer as object) ?? {}) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
