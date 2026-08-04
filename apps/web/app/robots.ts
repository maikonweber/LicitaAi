import type { MetadataRoute } from "next";
import { absoluteUrl, siteConfig } from "@/lib/site";

/** AI / generative-engine crawlers that should see public marketing pages */
const AI_BOTS = [
  "GPTBot",
  "ChatGPT-User",
  "Google-Extended",
  "anthropic-ai",
  "ClaudeBot",
  "PerplexityBot",
  "Applebot-Extended",
  "Bytespider",
  "CCBot",
] as const;

const PUBLIC_ALLOW = ["/", "/login", "/register", "/llms.txt", "/opengraph-image", "/icon"];
const APP_DISALLOW = [
  "/dashboard",
  "/licitacoes",
  "/alertas",
  "/chat",
  "/billing",
  "/configuracoes",
  "/api/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: APP_DISALLOW,
      },
      ...AI_BOTS.map((userAgent) => ({
        userAgent,
        allow: PUBLIC_ALLOW,
        disallow: APP_DISALLOW,
      })),
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: new URL(siteConfig.url).host,
  };
}
