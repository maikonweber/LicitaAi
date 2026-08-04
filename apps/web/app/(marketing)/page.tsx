import type { Metadata } from "next";
import { HomePage } from "@/components/landing/home-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} — Inteligência para licitações públicas`,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: `${siteConfig.name} — Inteligência para licitações públicas`,
    description: siteConfig.description,
    url: "/",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — Inteligência para licitações públicas`,
    description: siteConfig.description,
  },
};

export default function Page() {
  return <HomePage />;
}
