"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, Loader2, Mail, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/lib/api";

export default function ForgotPasswordForm() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit() {
    if (loading) return;
    const email = emailRef.current?.value.trim() ?? "";
    if (!email) {
      toast.error("Informe seu e-mail");
      return;
    }

    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      // A resposta não revela se o e-mail existe — sempre mostramos a mesma
      // mensagem de sucesso, para não expor quais contas estão cadastradas.
      setSent(true);
    } catch {
      toast.error("Não foi possível enviar o link agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleSubmit();
    }
  }

  if (sent) {
    return (
      <div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50">
          <MailCheck className="h-5 w-5 text-emerald-600" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900">Verifique seu e-mail</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">
          Se houver uma conta cadastrada com esse e-mail, enviamos um link para redefinir a senha.
          O link expira em 1 hora.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para o login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Recuperar senha</h1>
      <p className="mt-1.5 text-sm text-zinc-500">
        Informe o e-mail da sua conta e enviaremos um link para redefinir a senha.
      </p>

      <div className="mt-8 space-y-4" onKeyDown={onKeyDown}>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              id="email"
              name="email"
              type="email"
              required
              ref={emailRef}
              placeholder="marina@empresa.com"
              autoComplete="email"
              className="pl-9"
            />
          </div>
        </div>
        <Button
          type="button"
          className="w-full bg-emerald-600 hover:bg-emerald-700"
          disabled={loading}
          onClick={() => void handleSubmit()}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enviar link de recuperação"}
        </Button>
      </div>

      <Link
        href="/login"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para o login
      </Link>
    </div>
  );
}
