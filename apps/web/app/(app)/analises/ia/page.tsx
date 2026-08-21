"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { aiApi, dashboardApi } from "@/lib/api";
import type { ListAiUsageFilters } from "@/lib/api/types";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatDateTime } from "@/lib/utils";

export default function ConsultasIaPage() {
  const router = useRouter();
  const canAccess = useCan(Role.MANAGER);
  const [feature, setFeature] = useState("");
  const [filters, setFilters] = useState<ListAiUsageFilters>({ limit: 20 });

  useEffect(() => {
    if (!canAccess) router.replace("/licitacoes");
  }, [canAccess, router]);

  const { data: kpis, isLoading: kpisLoading } = useQuery({
    queryKey: ["dashboard", "kpis"],
    queryFn: dashboardApi.getKpis,
    enabled: canAccess,
  });

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["ai", "usage", filters],
    queryFn: () => aiApi.listUsage(filters),
    enabled: canAccess,
  });

  if (!canAccess) return null;

  function applyFeature(e: React.FormEvent) {
    e.preventDefault();
    setFilters({ limit: 20, feature: feature.trim() || undefined });
  }

  function loadMore() {
    if (data?.meta.nextCursor) {
      setFilters((prev) => ({ ...prev, cursor: data.meta.nextCursor }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Voltar ao dashboard
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">Uso de IA</h1>
        <p className="text-zinc-500">Consultas de IA (resumos, chat etc.) e custo associado</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-zinc-500">Consultas IA (total)</CardTitle>
          </CardHeader>
          <CardContent>
            {kpisLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <p className="text-2xl font-bold">{kpis?.consultasIa ?? "—"}</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-zinc-500">Custo IA total (USD)</CardTitle>
          </CardHeader>
          <CardContent>
            {kpisLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <p className="text-2xl font-bold">
                {kpis?.custoIaUsd != null ? `US$ ${kpis.custoIaUsd.toFixed(2)}` : "—"}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={applyFeature} className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label htmlFor="feature">Recurso (feature)</Label>
              <Input
                id="feature"
                placeholder="resumo, chat..."
                value={feature}
                onChange={(e) => setFeature(e.target.value)}
                className="w-56"
              />
            </div>
            <Button type="submit" disabled={isFetching}>
              Filtrar
            </Button>
            {filters.feature && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFeature("");
                  setFilters({ limit: 20 });
                }}
              >
                Limpar
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data?.data.length ? (
            <div className="p-12 text-center text-zinc-500">
              Nenhum registro de uso de IA encontrado.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recurso</TableHead>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Tokens (in/out)</TableHead>
                  <TableHead>Custo (USD)</TableHead>
                  <TableHead>Data</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((usage) => (
                  <TableRow key={usage.id}>
                    <TableCell className="font-medium">{usage.feature}</TableCell>
                    <TableCell className="text-sm text-zinc-600">{usage.model ?? "—"}</TableCell>
                    <TableCell className="text-sm text-zinc-600">
                      {usage.tokensIn ?? "—"} / {usage.tokensOut ?? "—"}
                    </TableCell>
                    <TableCell>{usage.costUsd != null ? `US$ ${usage.costUsd.toFixed(4)}` : "—"}</TableCell>
                    <TableCell>{formatDateTime(usage.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {data?.meta.nextCursor && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={loadMore} disabled={isFetching}>
            Carregar mais
          </Button>
        </div>
      )}
    </div>
  );
}
