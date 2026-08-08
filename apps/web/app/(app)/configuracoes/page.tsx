"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiKeysApi, tenantApi } from "@/lib/api";
import type { ApiKeyCreated } from "@/lib/api/types";
import { ROLE_LABELS, Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { siteConfig } from "@/lib/site";

export default function ConfiguracoesPage() {
  const canViewMembers = useCan(Role.MANAGER);
  const canInvite = useCan(Role.ADMIN);
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("USER");
  const [keyName, setKeyName] = useState("Cursor MCP");
  const [createdKey, setCreatedKey] = useState<ApiKeyCreated | null>(null);

  const { data: tenant, isLoading: tenantLoading } = useQuery({
    queryKey: ["tenant", "me"],
    queryFn: tenantApi.getMe,
  });

  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["tenant", "members"],
    queryFn: tenantApi.listMembers,
    enabled: canViewMembers,
  });

  const { data: apiKeys, isLoading: keysLoading } = useQuery({
    queryKey: ["auth", "api-keys"],
    queryFn: apiKeysApi.list,
  });

  const inviteMutation = useMutation({
    mutationFn: () => tenantApi.invite(email, role),
    onSuccess: () => {
      toast.success("Convite enviado");
      setEmail("");
      queryClient.invalidateQueries({ queryKey: ["tenant", "members"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createKeyMutation = useMutation({
    mutationFn: () => apiKeysApi.create({ name: keyName.trim() || "MCP Authorization", expiresInDays: 365 }),
    onSuccess: (data) => {
      setCreatedKey(data);
      queryClient.invalidateQueries({ queryKey: ["auth", "api-keys"] });
      toast.success("Authorization gerada — copie agora; não será exibida de novo");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revokeKeyMutation = useMutation({
    mutationFn: (id: string) => apiKeysApi.revoke(id),
    onSuccess: () => {
      toast.success("Chave revogada");
      queryClient.invalidateQueries({ queryKey: ["auth", "api-keys"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado`);
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  const mcpUrl = createdKey?.mcpUrl ?? `${siteConfig.url}/api/mcp`;
  const cursorSnippet = createdKey
    ? JSON.stringify(
        {
          mcpServers: {
            licitamais: {
              url: createdKey.mcpUrl,
              headers: {
                Authorization: createdKey.authorization,
              },
            },
          },
        },
        null,
        2,
      )
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-zinc-500">Organização, equipe e Authorization MCP</p>
      </div>

      {tenantLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : tenant ? (
        <Card>
          <CardHeader>
            <CardTitle>Organização</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-zinc-500">Nome:</span> {tenant.name}
            </p>
            {tenant.subscription && (
              <p>
                <span className="text-zinc-500">Plano:</span> {tenant.subscription.planId} (
                {tenant.subscription.status})
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Authorization MCP</CardTitle>
          <CardDescription>
            Gere um token para conectar Cursor, Claude ou outros clientes ao endpoint{" "}
            <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs">{mcpUrl}</code>. O valor
            completo só aparece uma vez.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              createKeyMutation.mutate();
            }}
          >
            <div className="flex-1 space-y-2">
              <Label htmlFor="key-name">Nome da chave</Label>
              <Input
                id="key-name"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="Cursor MCP"
                maxLength={80}
              />
            </div>
            <Button type="submit" disabled={createKeyMutation.isPending}>
              {createKeyMutation.isPending ? "Gerando..." : "Gerar Authorization"}
            </Button>
          </form>

          {createdKey ? (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
              <p className="font-medium text-emerald-950">
                Guarde este token agora — não será mostrado novamente.
              </p>
              <div className="space-y-1">
                <Label>Authorization</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input readOnly value={createdKey.authorization} className="font-mono text-xs" />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => copyText("Authorization", createdKey.authorization)}
                  >
                    Copiar
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Token (sem Bearer)</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input readOnly value={createdKey.token} className="font-mono text-xs" />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => copyText("Token", createdKey.token)}
                  >
                    Copiar
                  </Button>
                </div>
              </div>
              {cursorSnippet ? (
                <div className="space-y-1">
                  <Label>Snippet Cursor (mcp.json)</Label>
                  <pre className="overflow-x-auto rounded-md bg-zinc-950 p-3 text-xs text-zinc-100">
                    {cursorSnippet}
                  </pre>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => copyText("Snippet", cursorSnippet)}
                  >
                    Copiar snippet
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {keysLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : apiKeys && apiKeys.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Prefixo</TableHead>
                  <TableHead>Expira</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apiKeys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell>{key.name}</TableCell>
                    <TableCell>
                      <code className="text-xs">lm_{key.keyPrefix}_…</code>
                    </TableCell>
                    <TableCell className="text-zinc-500">
                      {key.expiresAt
                        ? new Date(key.expiresAt).toLocaleDateString("pt-BR")
                        : "Sem expiração"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600"
                        disabled={revokeKeyMutation.isPending}
                        onClick={() => {
                          if (confirm(`Revogar chave ${key.name}?`)) {
                            revokeKeyMutation.mutate(key.id);
                          }
                        }}
                      >
                        Revogar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-zinc-500">Nenhuma chave ativa ainda.</p>
          )}
        </CardContent>
      </Card>

      {canViewMembers && (
        <Card>
          <CardHeader>
            <CardTitle>Membros da equipe</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {membersLoading ? (
              <div className="p-6">
                <Skeleton className="h-20 w-full" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Perfil</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members?.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>{m.user.name ?? "—"}</TableCell>
                      <TableCell>{m.user.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {ROLE_LABELS[m.role as Role] ?? m.role}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {canInvite && (
        <Card>
          <CardHeader>
            <CardTitle>Convidar usuário</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault();
                inviteMutation.mutate();
              }}
            >
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="invite-email">E-mail</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Perfil</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USER">Usuário</SelectItem>
                    <SelectItem value="ANALYST">Analista</SelectItem>
                    <SelectItem value="MANAGER">Gerente</SelectItem>
                    <SelectItem value="ADMIN">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" disabled={inviteMutation.isPending}>
                  {inviteMutation.isPending ? "Enviando..." : "Enviar convite"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
