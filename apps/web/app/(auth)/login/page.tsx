import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./login-form";
import { absoluteUrl, defaultOgImages, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Entrar",
  description: `Acesse sua conta ${siteConfig.name} para monitorar licitações do PNCP, alertas e chat com editais.`,
  alternates: { canonical: "/login" },
  openGraph: {
    title: `Entrar · ${siteConfig.name}`,
    description: `Acesse sua conta ${siteConfig.name}.`,
    url: absoluteUrl("/login"),
    images: defaultOgImages,
  },
  twitter: {
    card: "summary_large_image",
    title: `Entrar · ${siteConfig.name}`,
    images: [absoluteUrl(siteConfig.ogImage.url)],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-zinc-200" />}>
      <LoginForm />
    </Suspense>
  );
}
