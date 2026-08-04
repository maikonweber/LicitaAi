import type { Metadata } from "next";
import RegisterForm from "./register-form";
import { absoluteUrl, defaultOgImages, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Criar conta",
  description: `Crie sua conta ${siteConfig.name} e comece a monitorar licitações públicas do PNCP com IA, alertas e chat com editais.`,
  alternates: { canonical: "/register" },
  openGraph: {
    title: `Criar conta · ${siteConfig.name}`,
    description: `Comece a monitorar licitações públicas com IA.`,
    url: absoluteUrl("/register"),
    images: defaultOgImages,
  },
  twitter: {
    card: "summary_large_image",
    title: `Criar conta · ${siteConfig.name}`,
    images: [absoluteUrl(siteConfig.ogImage.url)],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RegisterPage() {
  return <RegisterForm />;
}
