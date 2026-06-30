"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { tenantApi } from "@/lib/api";
import { ROLE_LABELS, Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";

export default function ConfiguracoesPage() {
  const canViewMembers = useCan(Role.MANAGER);
  const canInvite = useCan(Role.ADMIN);
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("USER");

  const { data: tenant, isLoading: tenantLoading } = useQuery({
    queryKey: ["tenant", "me"],
    queryFn: tenantApi.getMe,
  });

  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["tenant", "members"],
    queryFn: tenantApi.listMembers,
    enabled: canViewMembers,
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-zinc-500">Organização e equipe</p>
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
