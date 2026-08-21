"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { aiApi } from "@/lib/api";
import type { ListResumosFilters } from "@/lib/api/types";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { cn, formatDateTime } from "@/lib/utils";

const RISCO_STYLES: Record<string, string> = {
  BAIXO: "border-emerald-200 bg-emerald-50 text-emerald-700",
  MEDIO: "border-amber-200 bg-amber-50 text-amber-700",
  ALTO: "border-red-200 bg-red-50 text-red-700",
};

export default function ResumosGeradosPage() {
  const router = useRouter();
  const canAccess = useCan(Role.MANAGER);
  const [filters, setFilters] = useState<ListResumosFilters>({ limit: 20 });

  useEffect(() => {
    if (!canAccess) router.replace("/licitacoes");
  }, [canAccess, router]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["ai", "resumos", filters],
    queryFn: () => aiApi.listResumos(filters),
    enabled: canAccess,
  });

  if (!canAccess) return null;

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
        <h1 className="text-2xl font-bold">Resumos gerados</h1>
        <p className="text-zinc-500">Resumos de IA gerados por licitação (um por licitação)</p>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data?.data.length ? (
            <div className="p-12 text-center text-zinc-500">Nenhum resumo gerado ainda.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Licitação</TableHead>
                  <TableHead>Objeto (resumo)</TableHead>
                  <TableHead>Risco</TableHead>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Gerado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((resumo) => (
                  <TableRow key={resumo.id}>
                    <TableCell>
                      <Link
                        href={`/licitacoes/${resumo.licitacaoId}`}
                        className="font-medium hover:underline"
                      >
                        Ver licitação
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-md text-sm text-zinc-600">
                      {resumo.excerpt ?? "—"}
                    </TableCell>
                    <TableCell>
                      {resumo.risco ? (
                        <Badge
                          variant="outline"
                          className={cn(RISCO_STYLES[resumo.risco] ?? "")}
                        >
                          {resumo.risco}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-zinc-600">{resumo.model ?? "—"}</TableCell>
                    <TableCell>{formatDateTime(resumo.createdAt)}</TableCell>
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
