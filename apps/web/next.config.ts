import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // next dev behind nginx: allow browser origin so client chunks/HMR hydrate
  allowedDevOrigins: [
    "licitacao.muttercorp.com.br",
    "https://licitacao.muttercorp.com.br",
    "localhost:3001",
    "127.0.0.1:3001",
  ],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/api/mcp",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET, POST, DELETE, OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value: "Content-Type, Authorization, mcp-protocol-version, mcp-session-id, Accept",
          },
          { key: "Access-Control-Expose-Headers", value: "mcp-session-id" },
        ],
      },
      {
        source: "/.well-known/oauth-protected-resource",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
        ],
      },
    ];
  },
};

export default nextConfig;
