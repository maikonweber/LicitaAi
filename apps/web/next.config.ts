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
    ];
  },
};

export default nextConfig;
