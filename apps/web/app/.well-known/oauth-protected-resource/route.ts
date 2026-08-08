import { protectedResourceHandler, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { siteConfig } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * RFC 9728 Protected Resource Metadata for MCP clients.
 * Auth is Bearer JWT (LicitaMais API) — not a full OAuth AS yet.
 */
const handler = protectedResourceHandler({
  authServerUrls: [siteConfig.url],
  resourceUrl: `${siteConfig.url}/api/mcp`,
});

const options = metadataCorsOptionsRequestHandler();

export { handler as GET, options as OPTIONS };
