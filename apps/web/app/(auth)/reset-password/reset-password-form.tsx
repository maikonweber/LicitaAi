"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/lib/api";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit() {
    if (loading) return;
    const password = passwordRef.current?.value ?? "";
    const confirm = confirmRef.current?.value ?? "";

    if (password.length < 8) {
      toast.error("A senha precisa ter no mínimo 8 caracteres");
      return;
    }
    if (password !== confirm) {
      toast.error("As senhas não coincidem");
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Link inválido ou expirado. Solicite um novo.",
      );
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

  if (!token) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Link inválido</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">
          Este link de redefinição de senha é inválido ou já foi usado. Solicite um novo link.
        </p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Solicitar novo link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900">Senha redefinida</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">
          Sua senha foi alterada com sucesso. Já pode entrar com a nova senha.
        </p>
        <Button
          className="mt-6 w-full bg-emerald-600 hover:bg-emerald-700"
          onClick={() => router.push("/login")}
        >
          Ir para o login
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Redefinir senha</h1>
      <p className="mt-1.5 text-sm text-zinc-500">Escolha uma nova senha para sua conta.</p>

      <div className="mt-8 space-y-4" onKeyDown={onKeyDown}>
        <div className="space-y-2">
          <Label htmlFor="password">Nova senha</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              ref={passwordRef}
              autoComplete="new-password"
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirmar nova senha</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              ref={confirmRef}
              autoComplete="new-password"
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
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Redefinir senha"}
        </Button>
      </div>
    </div>
  );
}
