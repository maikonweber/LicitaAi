import type { Metadata } from "next";
import ForgotPasswordForm from "./forgot-password-form";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Recuperar senha",
  description: `Recupere o acesso à sua conta ${siteConfig.name}.`,
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
