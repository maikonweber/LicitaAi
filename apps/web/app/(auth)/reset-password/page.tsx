import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPasswordForm from "./reset-password-form";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Redefinir senha",
  description: `Defina uma nova senha para sua conta ${siteConfig.name}.`,
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-zinc-100" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
