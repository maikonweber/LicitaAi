"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { alertsApi } from "@/lib/api";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatDateTime } from "@/lib/utils";

export default function AlertasPage() {
  const canAccess = useCan(Role.ANALYST);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [keywords, setKeywords] = useState("");
  const [uf, setUf] = useState("");
  const [name, setName] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["alerts"],
    queryFn: alertsApi.list,
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: alertsApi.create,
    onSuccess: () => {
      toast.success("Alerta criado");
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      setOpen(false);
      setName("");
      setKeywords("");
      setUf("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!canAccess) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-white p-8 text-center">
        <p className="text-zinc-500">Você precisa de perfil Analista ou superior para gerenciar alertas.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Alertas</h1>
          <p className="text-zinc-500">Receba notificações sobre novas oportunidades</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Novo alerta
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar alerta</DialogTitle>
              <DialogDescription>Defina critérios para monitoramento automático</DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const criteria: Record<string, unknown> = {};
                if (keywords) criteria.keywords = keywords.split(",").map((k) => k.trim());
                if (uf) criteria.uf = [uf.toUpperCase()];
                createMutation.mutate({
                  name,
                  criteria,
                  channels: ["EMAIL"],
                });
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="name">Nome</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="keywords">Palavras-chave (separadas por vírgula)</Label>
                <Input
                  id="keywords"
                  placeholder="software, TI"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="uf-alert">UF</Label>
                <Input id="uf-alert" placeholder="SP" maxLength={2} value={uf} onChange={(e) => setUf(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Criando..." : "Criar alerta"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : !data?.length ? (
        <Card>
          <CardContent className="py-12 text-center text-zinc-500">
            Nenhum alerta configurado. Crie seu primeiro alerta para não perder oportunidades.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {data.map((alert) => (
            <Card key={alert.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">{alert.name}</CardTitle>
                <Badge>{alert.active ? "Ativo" : "Inativo"}</Badge>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-zinc-600">
                <p>Canais: {alert.channels.join(", ")}</p>
                <p>Critérios: {JSON.stringify(alert.criteria)}</p>
                <p className="text-xs text-zinc-400">Criado em {formatDateTime(alert.createdAt)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
