import { siteConfig } from "@/lib/site";

export function LandingJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteConfig.url}/#organization`,
        name: siteConfig.name,
        alternateName: ["LicitaMais", "licitamais"],
        url: siteConfig.url,
        description: siteConfig.description,
        logo: `${siteConfig.url}/opengraph-image`,
      },
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        url: siteConfig.url,
        name: siteConfig.name,
        description: siteConfig.description,
        publisher: { "@id": `${siteConfig.url}/#organization` },
        inLanguage: "pt-BR",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteConfig.url}/#app`,
        name: siteConfig.name,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: siteConfig.description,
        url: siteConfig.url,
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "BRL",
          lowPrice: "0",
          highPrice: "799",
          offerCount: "4",
        },
        featureList: [
          "Monitoramento do PNCP",
          "Resumos executivos com IA",
          "Alertas personalizados por e-mail",
          "Chat com editais via RAG",
          "Dashboard de oportunidades",
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
