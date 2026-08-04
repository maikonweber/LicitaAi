import { absoluteUrl, siteConfig } from "@/lib/site";

export function LandingJsonLd() {
  const orgId = `${siteConfig.url}/#organization`;
  const websiteId = `${siteConfig.url}/#website`;
  const appId = `${siteConfig.url}/#app`;
  const webpageId = `${siteConfig.url}/#webpage`;

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: siteConfig.org.name,
        legalName: siteConfig.legalName,
        alternateName: [siteConfig.name, siteConfig.shortName, "licitamais"],
        url: siteConfig.org.url,
        email: siteConfig.org.email,
        description: siteConfig.description,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/icon"),
        },
        image: absoluteUrl(siteConfig.ogImage.url),
        areaServed: {
          "@type": "Country",
          name: "Brasil",
          sameAs: "https://www.wikidata.org/wiki/Q155",
        },
        knowsAbout: [
          "Licitações públicas",
          "PNCP",
          "Lei 14.133",
          "Pregão eletrônico",
          "Inteligência artificial",
        ],
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: siteConfig.url,
        name: siteConfig.name,
        description: siteConfig.description,
        publisher: { "@id": orgId },
        inLanguage: siteConfig.language,
        potentialAction: {
          "@type": "RegisterAction",
          target: absoluteUrl("/register"),
          name: "Criar conta",
        },
      },
      {
        "@type": "WebPage",
        "@id": webpageId,
        url: siteConfig.url,
        name: `${siteConfig.name} — Inteligência para licitações públicas`,
        description: siteConfig.description,
        isPartOf: { "@id": websiteId },
        about: { "@id": appId },
        inLanguage: siteConfig.language,
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: absoluteUrl(siteConfig.ogImage.url),
          width: siteConfig.ogImage.width,
          height: siteConfig.ogImage.height,
        },
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: ["h1", "[data-speakable]"],
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": appId,
        name: siteConfig.name,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Procurement intelligence",
        operatingSystem: "Web",
        description: siteConfig.description,
        url: siteConfig.url,
        image: absoluteUrl(siteConfig.ogImage.url),
        inLanguage: siteConfig.language,
        countriesSupported: siteConfig.country,
        areaServed: {
          "@type": "Country",
          name: "Brasil",
        },
        audience: {
          "@type": "BusinessAudience",
          audienceType: "Fornecedores do setor público brasileiro",
        },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "BRL",
          lowPrice: "0",
          highPrice: "799",
          offerCount: "4",
          url: absoluteUrl("/register"),
        },
        featureList: [
          "Monitoramento do PNCP",
          "Resumos executivos com IA",
          "Alertas personalizados por e-mail e Discord",
          "Chat com editais via RAG",
          "Filtros por UF, município, modalidade e valor",
          "Dashboard de oportunidades",
        ],
        publisher: { "@id": orgId },
      },
      {
        "@type": "FAQPage",
        "@id": `${siteConfig.url}/#faq`,
        mainEntity: [
          {
            "@type": "Question",
            name: "O que é o LicitaMais AI?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "É uma plataforma SaaS que monitora o PNCP, resume editais com IA, dispara alertas e permite conversar com os documentos das licitações públicas brasileiras.",
            },
          },
          {
            "@type": "Question",
            name: "O LicitaMais cobre todo o Brasil?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Sim. A plataforma monitora contratações do Portal Nacional de Contratações Públicas (PNCP) em todo o território brasileiro, com filtros por UF e município.",
            },
          },
          {
            "@type": "Question",
            name: "Quais canais de alerta estão disponíveis?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Na versão atual é possível receber alertas por e-mail e Discord, com base em palavras-chave, UF e outros critérios da regra de alerta.",
            },
          },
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
