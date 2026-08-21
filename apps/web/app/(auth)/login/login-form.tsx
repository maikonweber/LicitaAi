"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth/store";
import type { AuthUser } from "@/lib/api/types";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const defaultEmail = searchParams.get("email") ?? "";

  async function handleLogin() {
    if (loading) return;

    const email = emailRef.current?.value.trim() ?? "";
    const password = passwordRef.current?.value ?? "";

    if (!email || password.length < 8) {
      toast.error("Informe e-mail e senha (mín. 8 caracteres)");
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.login({ email, password });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail ?? err.message ?? "Falha no login");
      }

      const data = (await res.json()) as { accessToken: string; user: AuthUser };
      setAuth(data.accessToken, data.user);
      toast.success("Login realizado com sucesso");
      router.push(searchParams.get("from") ?? "/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao fazer login");
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleLogin();
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Acesse sua conta</h1>
      <p className="mt-1.5 text-sm text-zinc-500">
        Informe suas credenciais para acompanhar as licitações.
      </p>

      {/* Sem <form> nativo — evita navegação GET/POST com senha na URL */}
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
              defaultValue={defaultEmail}
              placeholder="marina@empresa.com"
              autoComplete="email"
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Senha</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Esqueceu a senha?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              ref={passwordRef}
              autoComplete="current-password"
              className="pl-9"
            />
          </div>
        </div>
        <Button
          type="button"
          className="w-full bg-emerald-600 hover:bg-emerald-700"
          disabled={loading}
          onClick={() => void handleLogin()}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar"}
        </Button>
      </div>

      <p className="mt-6 text-center text-sm text-zinc-500">
        Não tem conta?{" "}
        <Link href="/register" className="font-medium text-emerald-700 hover:text-emerald-800">
          Cadastre-se
        </Link>
      </p>
    </div>
  );
}
