"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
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
import { alertsApi, tenantApi } from "@/lib/api";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatDateTime } from "@/lib/utils";

const CHANNEL_OPTIONS = [
  { id: "EMAIL", label: "E-mail" },
  { id: "DISCORD", label: "Discord" },
] as const;

export default function AlertasPage() {
  const canAccess = useCan(Role.ANALYST);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [keywords, setKeywords] = useState("");
  const [uf, setUf] = useState("");
  const [name, setName] = useState("");
  const [channels, setChannels] = useState<string[]>(["EMAIL"]);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["alerts"],
    queryFn: alertsApi.list,
    enabled: canAccess,
  });

  const { data: tenant, isLoading: tenantLoading } = useQuery({
    queryKey: ["tenant", "me"],
    queryFn: tenantApi.getMe,
    enabled: canAccess,
  });

  useEffect(() => {
    const url = tenant?.notificationChannels?.discordWebhookUrl ?? "";
    setDiscordWebhookUrl(url);
  }, [tenant?.notificationChannels?.discordWebhookUrl]);

  const discordConfigured = Boolean(tenant?.notificationChannels?.discordConfigured);

  const createMutation = useMutation({
    mutationFn: alertsApi.create,
    onSuccess: () => {
      toast.success("Alerta criado");
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      setOpen(false);
      setName("");
      setKeywords("");
      setUf("");
      setChannels(["EMAIL"]);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const discordMutation = useMutation({
    mutationFn: (url: string | null) =>
      tenantApi.updateNotificationChannels({ discordWebhookUrl: url }),
    onSuccess: (result) => {
      toast.success(
        result.discordConfigured ? "Canal Discord salvo" : "Canal Discord removido",
      );
      queryClient.invalidateQueries({ queryKey: ["tenant", "me"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function toggleChannel(channelId: string) {
    setChannels((prev) => {
      if (prev.includes(channelId)) {
        return prev.filter((c) => c !== channelId);
      }
      return [...prev, channelId];
    });
  }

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
                if (!channels.length) {
                  toast.error("Selecione ao menos um canal");
                  return;
                }
                if (channels.includes("DISCORD") && !discordConfigured) {
                  toast.error("Cadastre o webhook Discord abaixo antes de usar esse canal");
                  return;
                }
                const criteria: Record<string, unknown> = {};
                if (keywords) criteria.keywords = keywords.split(",").map((k) => k.trim()).filter(Boolean);
                if (uf) criteria.uf = [uf.toUpperCase()];
                createMutation.mutate({
                  name,
                  criteria,
                  channels,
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
              <div className="space-y-2">
                <Label>Canais de notificação</Label>
                <div className="flex flex-wrap gap-3">
                  {CHANNEL_OPTIONS.map((option) => {
                    const checked = channels.includes(option.id);
                    const disabled = option.id === "DISCORD" && !discordConfigured;
                    return (
                      <label
                        key={option.id}
                        className={`flex items-center gap-2 text-sm ${disabled ? "cursor-not-allowed text-zinc-400" : "cursor-pointer"}`}
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-zinc-900"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleChannel(option.id)}
                        />
                        {option.label}
                      </label>
                    );
                  })}
                </div>
                {!discordConfigured && (
                  <p className="text-xs text-zinc-500">
                    Para usar Discord, cadastre o webhook na seção abaixo.
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Criando..." : "Criar alerta"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Canal Discord</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-zinc-500">
            Cole a URL do webhook do canal Discord para receber mensagens dos alertas.
            Em Discord: Configurações do canal → Integrações → Webhooks.
          </p>
          {tenantLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <form
              className="flex flex-col gap-3 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                discordMutation.mutate(discordWebhookUrl.trim() || null);
              }}
            >
              <div className="flex-1 space-y-2">
                <Label htmlFor="discord-webhook">Webhook URL</Label>
                <Input
                  id="discord-webhook"
                  type="url"
                  placeholder="https://discord.com/api/webhooks/..."
                  value={discordWebhookUrl}
                  onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                />
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" disabled={discordMutation.isPending}>
                  {discordMutation.isPending ? "Salvando..." : "Salvar"}
                </Button>
                {discordConfigured && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={discordMutation.isPending}
                    onClick={() => {
                      setDiscordWebhookUrl("");
                      discordMutation.mutate(null);
                    }}
                  >
                    Remover
                  </Button>
                )}
              </div>
            </form>
          )}
          {discordConfigured && (
            <Badge variant="outline">Discord configurado</Badge>
          )}
        </CardContent>
      </Card>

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
