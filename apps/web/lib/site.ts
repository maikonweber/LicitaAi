export const siteConfig = {
  name: "LicitaMais AI",
  shortName: "LicitaMais",
  legalName: "LicitaMais AI by MutterCorp",
  tagline: "O copiloto de inteligência comercial para quem vende ao governo.",
  description:
    "LicitaMais AI monitora o PNCP, resume editais com inteligência artificial, dispara alertas personalizados e permite conversar com os documentos das licitações públicas brasileiras.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://licitacao.muttercorp.com.br").replace(
    /\/$/,
    "",
  ),
  locale: "pt_BR",
  language: "pt-BR",
  country: "BR",
  geo: {
    region: "BR",
    placename: "Brasil",
    /** Centro aproximado do território brasileiro (ICBM) */
    position: "-14.2350;-51.9253",
    latitude: -14.235,
    longitude: -51.9253,
  },
  org: {
    name: "MutterCorp",
    url: "https://muttercorp.com.br",
    email: "contato@muttercorp.com.br",
  },
  social: {
    twitter: "@muttercorp",
  },
  ogImage: {
    url: "/opengraph-image",
    width: 1200,
    height: 630,
    alt: "LicitaMais AI — monitoramento PNCP, resumos com IA e alertas para quem vende ao governo",
  },
  keywords: [
    "licitamais",
    "LicitaMais AI",
    "licitações públicas",
    "licitação",
    "PNCP",
    "Portal Nacional de Contratações Públicas",
    "inteligência artificial licitações",
    "resumo de editais",
    "alertas de licitação",
    "alertas Discord licitação",
    "RAG editais",
    "chat com edital",
    "monitoramento de licitações",
    "oportunidades governo",
    "Lei 14.133",
    "licitações Brasil",
    "fornecedor governo",
    "pregão eletrônico",
  ],
  links: {
    login: "/login",
    register: "/register",
    billing: "/register",
  },
} as const;

export function absoluteUrl(path = "/"): string {
  if (path.startsWith("http")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.url}${normalized === "/" ? "" : normalized}`;
}

export const defaultOgImages = [
  {
    url: siteConfig.ogImage.url,
    width: siteConfig.ogImage.width,
    height: siteConfig.ogImage.height,
    alt: siteConfig.ogImage.alt,
  },
];
