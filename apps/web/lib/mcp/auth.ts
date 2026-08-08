import type { AuthInfo } from "@modelcontextprotocol/server";
import { getApiUrl } from "@/lib/auth/cookies";

/**
 * MCP gateway auth:
 * - Bearer JWT do LicitaMais (access token da API), ou
 * - Bearer igual a MCP_API_KEY (usa MCP_BEARER_TOKEN como JWT da API).
 *
 * Em desenvolvimento, se MCP_API_KEY não estiver definido, MCP_BEARER_TOKEN
 * pode ser usado sozinho quando o cliente não envia Authorization.
 */
export async function verifyMcpToken(
  _req: Request,
  bearerToken?: string,
): Promise<AuthInfo | undefined> {
  const apiKey = process.env.MCP_API_KEY?.trim();
  const serviceToken = process.env.MCP_BEARER_TOKEN?.trim();

  let accessToken: string | undefined;

  if (bearerToken) {
    if (apiKey && bearerToken === apiKey) {
      accessToken = serviceToken;
      if (!accessToken) {
        return undefined;
      }
    } else {
      accessToken = bearerToken;
    }
  } else if (!apiKey && serviceToken) {
    accessToken = serviceToken;
  }

  if (!accessToken) {
    return undefined;
  }

  try {
    const response = await fetch(`${getApiUrl()}/tenants/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) {
      return undefined;
    }
    const tenant = (await response.json()) as { id?: string; name?: string };
    return {
      token: accessToken,
      clientId: tenant.id ?? "licitamais",
      scopes: ["licitamais"],
      extra: { tenantId: tenant.id, tenantName: tenant.name },
    };
  } catch {
    return undefined;
  }
}
