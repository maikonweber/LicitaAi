"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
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
import { licitacoesApi } from "@/lib/api";
import type { BuscarLicitacoesFilters } from "@/lib/api/types";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function LicitacoesPage() {
  const [filters, setFilters] = useState<BuscarLicitacoesFilters>({ limit: 20 });
  const [q, setQ] = useState("");
  const [uf, setUf] = useState("");

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["licitacoes", filters],
    queryFn: () => licitacoesApi.search(filters),
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setFilters({
      q: q || undefined,
      uf: uf ? [uf.toUpperCase()] : undefined,
      limit: 20,
    });
  }

  function loadMore() {
    if (data?.meta.nextCursor) {
      setFilters((prev) => ({ ...prev, cursor: data.meta.nextCursor }));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Licitações</h1>
        <p className="text-zinc-500">Busque e analise editais do PNCP</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="q">Buscar</Label>
              <Input
                id="q"
                placeholder="Palavra-chave no objeto..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="uf">UF</Label>
              <Input
                id="uf"
                placeholder="SP"
                maxLength={2}
                value={uf}
                onChange={(e) => setUf(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={isFetching}>
                {isFetching ? "Buscando..." : "Buscar"}
              </Button>
            </div>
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
              Nenhuma licitação encontrada. Ajuste os filtros ou aguarde a sincronização PNCP.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Objeto</TableHead>
                  <TableHead>UF</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Publicação</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((lic) => (
                  <TableRow key={lic.id}>
                    <TableCell className="max-w-md">
                      <Link href={`/licitacoes/${lic.id}`} className="font-medium hover:underline">
                        {lic.objeto}
                      </Link>
                      <p className="text-xs text-zinc-500">{lic.pncpId}</p>
                    </TableCell>
                    <TableCell>
                      {lic.uf && <Badge variant="outline">{lic.uf}</Badge>}
                    </TableCell>
                    <TableCell>
                      {lic.valorEstimado != null ? formatCurrency(lic.valorEstimado) : "—"}
                    </TableCell>
                    <TableCell>{formatDate(lic.dataPublicacao)}</TableCell>
                    <TableCell>{lic.situacao ?? "—"}</TableCell>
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
