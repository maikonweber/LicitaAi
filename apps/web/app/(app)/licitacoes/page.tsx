"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible } from "@/components/ui/collapsible";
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
import { keywordsApi, licitacoesApi, syncApi } from "@/lib/api";
import type { BuscarLicitacoesFilters } from "@/lib/api/types";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatCurrency, formatDate } from "@/lib/utils";

const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

const MODALIDADES = [
  "Pregão - Eletrônico",
  "Pregão - Presencial",
  "Dispensa",
  "Inexigibilidade",
  "Concorrência - Eletrônica",
  "Concorrência - Presencial",
  "Concurso",
  "Diálogo Competitivo",
  "Leilão - Eletrônico",
  "Credenciamento",
] as const;

const SITUACOES = [
  "Divulgada no PNCP",
  "Revogada",
  "Anulada",
  "Suspensa",
  "Encerrada",
] as const;

type FormState = {
  q: string;
  uf: string;
  municipio: string;
  modalidade: string;
  situacao: string;
  valorMin: string;
  valorMax: string;
  publicadaDe: string;
  publicadaAte: string;
};

const EMPTY_FORM: FormState = {
  q: "",
  uf: "",
  municipio: "",
  modalidade: "",
  situacao: "",
  valorMin: "",
  valorMax: "",
  publicadaDe: "",
  publicadaAte: "",
};

function parseMoney(value: string): number | undefined {
  const trimmed = value.trim().replace(/\./g, "").replace(",", ".");
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function toFilters(form: FormState, limit = 20): BuscarLicitacoesFilters {
  return {
    q: form.q.trim() || undefined,
    uf: form.uf ? [form.uf.toUpperCase()] : undefined,
    municipio: form.municipio.trim() || undefined,
    modalidade: form.modalidade.trim() || undefined,
    situacao: form.situacao.trim() || undefined,
    valorMin: parseMoney(form.valorMin),
    valorMax: parseMoney(form.valorMax),
    publicadaDe: form.publicadaDe || undefined,
    publicadaAte: form.publicadaAte || undefined,
    limit,
  };
}

function activeFilterChips(filters: BuscarLicitacoesFilters): Array<{ key: string; label: string }> {
  const chips: Array<{ key: string; label: string }> = [];
  if (filters.q) chips.push({ key: "q", label: `Objeto: ${filters.q}` });
  if (filters.uf?.[0]) chips.push({ key: "uf", label: `UF: ${filters.uf[0]}` });
  if (filters.municipio) chips.push({ key: "municipio", label: `Município: ${filters.municipio}` });
  if (filters.modalidade) chips.push({ key: "modalidade", label: `Modalidade: ${filters.modalidade}` });
  if (filters.situacao) chips.push({ key: "situacao", label: `Situação: ${filters.situacao}` });
  if (filters.valorMin != null) chips.push({ key: "valorMin", label: `Valor mín.: ${formatCurrency(filters.valorMin)}` });
  if (filters.valorMax != null) chips.push({ key: "valorMax", label: `Valor máx.: ${formatCurrency(filters.valorMax)}` });
  if (filters.publicadaDe) chips.push({ key: "publicadaDe", label: `De: ${filters.publicadaDe}` });
  if (filters.publicadaAte) chips.push({ key: "publicadaAte", label: `Até: ${filters.publicadaAte}` });
  return chips;
}

export default function LicitacoesPage() {
  const queryClient = useQueryClient();
  const canSync = useCan(Role.ADMIN);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [filters, setFilters] = useState<BuscarLicitacoesFilters>({ limit: 20 });
  const [kw, setKw] = useState("");
  const [kwUf, setKwUf] = useState("");

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["licitacoes", filters],
    queryFn: () => licitacoesApi.search(filters),
  });

  const { data: keywords, isLoading: keywordsLoading } = useQuery({
    queryKey: ["keywords"],
    queryFn: keywordsApi.list,
  });

  const createKw = useMutation({
    mutationFn: () =>
      keywordsApi.create({
        keyword: kw.trim(),
        uf: kwUf.trim() ? kwUf.trim().toUpperCase() : undefined,
      }),
    onSuccess: () => {
      toast.success("Palavra-chave cadastrada — o sync PNCP usará ela na próxima rodada");
      setKw("");
      setKwUf("");
      queryClient.invalidateQueries({ queryKey: ["keywords"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeKw = useMutation({
    mutationFn: (id: string) => keywordsApi.remove(id),
    onSuccess: () => {
      toast.success("Palavra-chave removida");
      queryClient.invalidateQueries({ queryKey: ["keywords"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const syncNow = useMutation({
    mutationFn: syncApi.enqueueLicitacoes,
    onSuccess: () => toast.success("Sync PNCP enfileirado"),
    onError: (e: Error) => toast.error(e.message),
  });

  const chips = useMemo(() => activeFilterChips(filters), [filters]);

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const next = toFilters(form);
    if (
      next.valorMin != null &&
      next.valorMax != null &&
      next.valorMin > next.valorMax
    ) {
      toast.error("Valor mínimo não pode ser maior que o máximo");
      return;
    }
    if (
      next.publicadaDe &&
      next.publicadaAte &&
      next.publicadaDe > next.publicadaAte
    ) {
      toast.error("Data inicial não pode ser depois da final");
      return;
    }
    setFilters(next);
  }

  function clearFilters() {
    setForm(EMPTY_FORM);
    setFilters({ limit: 20 });
  }

  function removeChip(key: string) {
    const nextForm = { ...form };
    if (key === "q") nextForm.q = "";
    if (key === "uf") nextForm.uf = "";
    if (key === "municipio") nextForm.municipio = "";
    if (key === "modalidade") nextForm.modalidade = "";
    if (key === "situacao") nextForm.situacao = "";
    if (key === "valorMin") nextForm.valorMin = "";
    if (key === "valorMax") nextForm.valorMax = "";
    if (key === "publicadaDe") nextForm.publicadaDe = "";
    if (key === "publicadaAte") nextForm.publicadaAte = "";
    setForm(nextForm);
    setFilters(toFilters(nextForm));
  }

  function loadMore() {
    if (data?.meta.nextCursor) {
      setFilters((prev) => ({ ...prev, cursor: data.meta.nextCursor }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Licitações</h1>
          <p className="text-zinc-500">Busque e analise editais do PNCP</p>
        </div>
        {canSync && (
          <Button
            variant="outline"
            disabled={syncNow.isPending}
            onClick={() => syncNow.mutate()}
          >
            {syncNow.isPending ? "Enfileirando..." : "Sincronizar agora"}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-6">
          <Collapsible
            title="Palavras-chave de monitoramento"
            summary={`${keywords?.length ?? 0} palavra(s)-chave`}
            defaultOpen={false}
          >
            <div className="space-y-4">
              <p className="text-sm text-zinc-500">
                O worker PNCP só grava editais que casem com estas palavras (união de todas as
                organizações). Máx. 10 ativas por conta.
              </p>
              <form
                className="grid gap-3 sm:grid-cols-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (kw.trim().length >= 2) createKw.mutate();
                }}
              >
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="kw">Palavra-chave</Label>
                  <Input
                    id="kw"
                    placeholder="ex: tecnologia"
                    value={kw}
                    onChange={(e) => setKw(e.target.value)}
                    required
                    minLength={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kw-uf">UF (opcional)</Label>
                  <Input
                    id="kw-uf"
                    placeholder="SP"
                    maxLength={2}
                    value={kwUf}
                    onChange={(e) => setKwUf(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={createKw.isPending}>
                    {createKw.isPending ? "Salvando..." : "Adicionar"}
                  </Button>
                </div>
              </form>

              {keywordsLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : keywords?.length ? (
                <div className="flex flex-wrap gap-2">
                  {keywords.map((k) => (
                    <Badge key={k.id} variant="outline" className="gap-2 px-3 py-1.5">
                      <span>
                        {k.keyword}
                        {k.uf ? ` · ${k.uf}` : ""}
                        {!k.active ? " (inativa)" : ""}
                      </span>
                      <button
                        type="button"
                        className="text-zinc-400 hover:text-zinc-900"
                        onClick={() => removeKw.mutate(k.id)}
                        aria-label={`Remover ${k.keyword}`}
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-500">
                  Nenhuma palavra-chave ainda. Cadastre para iniciar a sincronização.
                </p>
              )}
            </div>
          </Collapsible>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <Collapsible
            title="Filtros"
            summary={chips.length > 0 ? `${chips.length} filtro(s) ativo(s)` : "Nenhum filtro ativo"}
            defaultOpen={false}
          >
            <div className="space-y-4">
              <form onSubmit={handleSearch} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="q">Objeto</Label>
                  <Input
                    id="q"
                    placeholder="Palavra-chave no objeto..."
                    value={form.q}
                    onChange={(e) => updateForm("q", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>UF</Label>
                  <Select
                    value={form.uf || "__all__"}
                    onValueChange={(v) => updateForm("uf", v === "__all__" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Todas</SelectItem>
                      {UFS.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="municipio">Município</Label>
                  <Input
                    id="municipio"
                    placeholder="São Paulo"
                    value={form.municipio}
                    onChange={(e) => updateForm("municipio", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Modalidade</Label>
                  <Select
                    value={form.modalidade || "__all__"}
                    onValueChange={(v) => updateForm("modalidade", v === "__all__" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Todas</SelectItem>
                      {MODALIDADES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Situação</Label>
                  <Select
                    value={form.situacao || "__all__"}
                    onValueChange={(v) => updateForm("situacao", v === "__all__" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Todas</SelectItem>
                      {SITUACOES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valorMin">Valor mínimo (R$)</Label>
                  <Input
                    id="valorMin"
                    inputMode="decimal"
                    placeholder="0"
                    value={form.valorMin}
                    onChange={(e) => updateForm("valorMin", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valorMax">Valor máximo (R$)</Label>
                  <Input
                    id="valorMax"
                    inputMode="decimal"
                    placeholder="1000000"
                    value={form.valorMax}
                    onChange={(e) => updateForm("valorMax", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="publicadaDe">Publicação de</Label>
                  <Input
                    id="publicadaDe"
                    type="date"
                    value={form.publicadaDe}
                    onChange={(e) => updateForm("publicadaDe", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="publicadaAte">Publicação até</Label>
                  <Input
                    id="publicadaAte"
                    type="date"
                    value={form.publicadaAte}
                    onChange={(e) => updateForm("publicadaAte", e.target.value)}
                  />
                </div>

                <div className="flex items-end gap-2 md:col-span-2 xl:col-span-4">
                  <Button type="submit" disabled={isFetching}>
                    {isFetching ? "Buscando..." : "Buscar"}
                  </Button>
                  <Button type="button" variant="outline" onClick={clearFilters}>
                    Limpar
                  </Button>
                </div>
              </form>

              {chips.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {chips.map((chip) => (
                    <Badge key={chip.key} variant="outline" className="gap-2 px-3 py-1.5">
                      <span>{chip.label}</span>
                      <button
                        type="button"
                        className="text-zinc-400 hover:text-zinc-900"
                        onClick={() => removeChip(chip.key)}
                        aria-label={`Remover filtro ${chip.label}`}
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </Collapsible>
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
                  <TableHead>Modalidade</TableHead>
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
                      <p className="text-xs text-zinc-500">
                        {lic.pncpId}
                        {lic.municipio ? ` · ${lic.municipio}` : ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      {lic.uf && <Badge variant="outline">{lic.uf}</Badge>}
                    </TableCell>
                    <TableCell className="max-w-[10rem] truncate text-sm text-zinc-600">
                      {lic.modalidade ?? "—"}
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
