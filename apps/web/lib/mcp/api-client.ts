import { getApiUrl } from "@/lib/auth/cookies";

export class McpApiError extends Error {
  status: number;
  body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "McpApiError";
    this.status = status;
    this.body = body;
  }
}

export async function mcpApiRequest<T>(
  path: string,
  accessToken: string,
  options: { method?: string; body?: unknown; skipAuth?: boolean } = {},
): Promise<T> {
  const { method = "GET", body, skipAuth } = options;
  const url = `${getApiUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const headers = new Headers();
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (!skipAuth) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let detail = text;
    try {
      const parsed = JSON.parse(text) as { detail?: string; message?: string | string[]; title?: string };
      detail =
        parsed.detail ??
        (Array.isArray(parsed.message) ? parsed.message.join(", ") : parsed.message) ??
        parsed.title ??
        text;
    } catch {
      /* keep raw */
    }
    throw new McpApiError(detail || `API ${response.status}`, response.status, text);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function buildQuery(params: Record<string, string | number | undefined | null | string[]>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item) search.append(key, item);
      }
    } else {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

export function errorResult(error: unknown) {
  const message =
    error instanceof McpApiError
      ? `API ${error.status}: ${error.message}`
      : error instanceof Error
        ? error.message
        : "Erro desconhecido";
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: message }],
  };
}

export function requireAccessToken(ctx: { http?: { authInfo?: { token?: string } } }): string {
  const token = ctx.http?.authInfo?.token;
  if (!token) {
    throw new Error("Autenticação necessária. Envie Authorization: Bearer <JWT ou MCP_API_KEY>.");
  }
  return token;
}
