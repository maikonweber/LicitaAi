"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card>
      <CardHeader>
        <CardTitle>Entrar</CardTitle>
        <CardDescription>Acesse sua conta para monitorar licitações</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Sem <form> nativo — evita navegação GET/POST com senha na URL */}
        <div className="space-y-4" onKeyDown={onKeyDown}>
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              ref={emailRef}
              defaultValue={defaultEmail}
              placeholder="marina@empresa.com"
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              ref={passwordRef}
              autoComplete="current-password"
            />
          </div>
          <Button type="button" className="w-full" disabled={loading} onClick={() => void handleLogin()}>
            {loading ? "Entrando..." : "Entrar"}
          </Button>
        </div>
        <p className="mt-4 text-center text-sm text-zinc-500">
          Não tem conta?{" "}
          <Link href="/register" className="font-medium text-zinc-900 underline">
            Cadastre-se
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
