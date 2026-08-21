"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { documentsApi } from "@/lib/api";
import { DOCUMENTO_STATUSES } from "@/lib/api/types";
import type { DocumentoStatusFilter, ListDocumentsFilters } from "@/lib/api/types";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatDateTime } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendente",
  PROCESSING: "Processando",
  INDEXED: "Indexado",
  FAILED: "Falhou",
};

function formatBytes(bytes?: number) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

export default function DocumentosIndexadosPage() {
  const router = useRouter();
  const canAccess = useCan(Role.MANAGER);
  const [status, setStatus] = useState<DocumentoStatusFilter | "">("");
  const [filters, setFilters] = useState<ListDocumentsFilters>({ limit: 20 });

  useEffect(() => {
    if (!canAccess) router.replace("/licitacoes");
  }, [canAccess, router]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["documents", filters],
    queryFn: () => documentsApi.list(filters),
    enabled: canAccess,
  });

  if (!canAccess) return null;

  function applyStatus(value: string) {
    const next = value === "__all__" ? "" : (value as DocumentoStatusFilter);
    setStatus(next);
    setFilters({ limit: 20, status: next || undefined });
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
        <h1 className="text-2xl font-bold">Documentos indexados</h1>
        <p className="text-zinc-500">PDFs e arquivos processados pela IA para busca e resumo</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-6">
          <div className="space-y-2">
            <p className="text-sm font-medium text-zinc-700">Status</p>
            <Select value={status || "__all__"} onValueChange={applyStatus}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos</SelectItem>
                {DOCUMENTO_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s] ?? s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
              Nenhum documento indexado ainda.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Fonte</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tamanho</TableHead>
                  <TableHead>Páginas</TableHead>
                  <TableHead>Indexado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="max-w-md">
                      <p className="font-medium">{doc.nome}</p>
                      {doc.licitacaoId && (
                        <Link
                          href={`/licitacoes/${doc.licitacaoId}`}
                          className="text-xs text-zinc-500 hover:underline"
                        >
                          Ver licitação
                        </Link>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{doc.fonte === "pncp" ? "PNCP" : "Upload"}</Badge>
                    </TableCell>
                    <TableCell>{STATUS_LABELS[doc.status] ?? doc.status}</TableCell>
                    <TableCell>{doc.hasStoredFile ? formatBytes(doc.sizeBytes) : "—"}</TableCell>
                    <TableCell>{doc.pages ?? "—"}</TableCell>
                    <TableCell>{formatDateTime(doc.createdAt)}</TableCell>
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
