import type { Metadata } from "next";
import { HomePage } from "@/components/landing/home-page";
import { absoluteUrl, defaultOgImages, siteConfig } from "@/lib/site";

const title = `${siteConfig.name} — Inteligência para licitações públicas`;

export const metadata: Metadata = {
  title: {
    absolute: title,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  alternates: {
    canonical: "/",
    languages: {
      "pt-BR": "/",
      "x-default": "/",
    },
  },
  openGraph: {
    title,
    description: siteConfig.description,
    url: absoluteUrl("/"),
    type: "website",
    locale: siteConfig.locale,
    siteName: siteConfig.name,
    countryName: "Brazil",
    images: defaultOgImages,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: siteConfig.description,
    images: [absoluteUrl(siteConfig.ogImage.url)],
  },
};

export default function Page() {
  return <HomePage />;
}
