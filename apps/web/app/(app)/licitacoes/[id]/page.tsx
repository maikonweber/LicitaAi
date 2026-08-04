"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Database,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  MessageSquare,
  Sparkles,
  Upload,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { aiApi, chatApi, documentsApi, licitacoesApi } from "@/lib/api";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatCurrency, formatDate } from "@/lib/utils";

const ESFERA: Record<string, string> = {
  F: "Federal",
  E: "Estadual",
  M: "Municipal",
  D: "Distrital",
};

const PODER: Record<string, string> = {
  E: "Executivo",
  L: "Legislativo",
  J: "Judiciário",
  N: "Não se aplica",
};

function formatCnpj(cnpj?: string) {
  const d = (cnpj ?? "").replace(/\D/g, "");
  if (d.length !== 14) return cnpj ?? "—";
  return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}

function DetailRow({ label, value }: { label: string; value?: ReactNode }) {
  if (value == null || value === "") return null;
  return (
    <div className="grid grid-cols-[140px_1fr] gap-2 border-b border-zinc-100 py-2 text-sm last:border-0">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="font-medium text-zinc-900">{value}</dd>
    </div>
  );
}

function resolvePncpArquivoSeq(doc: { id: string; pncpDocId?: string }): number | null {
  const raw = doc.pncpDocId ?? doc.id;
  const m = raw.match(/^pncp-(\d+)$/i);
  if (m) return Number(m[1]);
  if (/^\d+$/.test(raw)) return Number(raw);
  return null;
}

function buildPncpDownloadUrl(input: {
  cnpj?: string;
  ano?: number;
  sequencial?: number;
  pncpId?: string;
  docSeq: number;
}): string | null {
  let cnpj = (input.cnpj ?? "").replace(/\D/g, "");
  let ano = input.ano;
  let sequencial = input.sequencial;

  if ((!cnpj || !ano || !sequencial) && input.pncpId) {
    const m = input.pncpId.match(/^(\d{14})-1-(\d+)\/(\d{4})$/);
    if (m) {
      cnpj = m[1];
      sequencial = Number(m[2]);
      ano = Number(m[3]);
    }
  }

  if (!cnpj || !ano || !sequencial || !input.docSeq) return null;
  return `https://pncp.gov.br/pncp-api/v1/orgaos/${cnpj}/compras/${ano}/${sequencial}/arquivos/${input.docSeq}`;
}

function triggerBrowserDownload(href: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  anchor.target = "_blank";
  anchor.rel = "noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export default function LicitacaoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const canAnalyst = useCan(Role.ANALYST);
  const [searchQ, setSearchQ] = useState("");
  const [uploading, setUploading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexingDocId, setIndexingDocId] = useState<string | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);

  const { data: lic, isLoading } = useQuery({
    queryKey: ["licitacoes", id],
    queryFn: () => licitacoesApi.getById(id),
  });

  const resumoMutation = useMutation({
    mutationFn: () => aiApi.gerarResumo(id),
    onSuccess: () => toast.success("Resumo gerado com sucesso"),
    onError: (e: Error) => toast.error(e.message),
  });

  const favoriteMutation = useMutation({
    mutationFn: () => licitacoesApi.favorite(id),
    onSuccess: () => toast.success("Licitação favoritada"),
    onError: (e: Error) => toast.error(e.message),
  });

  const searchMutation = useMutation({
    mutationFn: (q: string) => documentsApi.search(q, id),
  });

  const chatMutation = useMutation({
    mutationFn: async () => {
      const session = await chatApi.createSession({
        licitacaoId: id,
        title: lic?.objeto?.slice(0, 80) ?? "Chat sobre licitação",
      });
      return session;
    },
    onSuccess: (session) => router.push(`/chat/${session.id}`),
    onError: (e: Error) => toast.error(e.message),
  });

  async function pollIndexStatus(documentId: string, onDone?: () => void) {
    const status = await documentsApi.getStatus(documentId);
    if (status.status === "INDEXED") {
      toast.success("Documento indexado para o chat RAG");
      queryClient.invalidateQueries({ queryKey: ["licitacoes", id] });
      onDone?.();
      return;
    }
    if (status.status === "FAILED") {
      toast.error("Falha na indexação do documento");
      onDone?.();
      return;
    }
    setTimeout(() => void pollIndexStatus(documentId, onDone), 2500);
  }

  async function handleUpload(file: File) {
    if (file.type !== "application/pdf") {
      toast.error("Apenas arquivos PDF são permitidos");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error("Arquivo muito grande (máx. 50MB)");
      return;
    }

    setUploading(true);
    try {
      const result = await documentsApi.upload(file, file.name, id);
      toast.success("PDF enviado para indexação");
      queryClient.invalidateQueries({ queryKey: ["licitacoes", id] });
      await pollIndexStatus(result.documentId, () => setUploading(false));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro no upload");
      setUploading(false);
    }
  }

  async function handleIndexDoc(doc: {
    id: string;
    nome?: string;
    url?: string;
    pncpDocId?: string;
    tipo?: string;
    status?: string;
  }) {
    if (!doc.url || !doc.nome) {
      toast.error("Documento sem URL do PNCP");
      return;
    }
    if (doc.status === "INDEXED") {
      toast.message("Documento já indexado");
      return;
    }
    setIndexingDocId(doc.id);
    try {
      const result = await documentsApi.indexUrl({
        url: doc.url,
        nome: doc.nome,
        licitacaoId: id,
        pncpDocId: doc.pncpDocId ?? doc.id,
      });
      toast.success(
        result.mode === "text-fallback"
          ? "Indexado com metadados (PDF indisponível)"
          : "Documento enviado para indexação RAG",
      );
      queryClient.invalidateQueries({ queryKey: ["licitacoes", id] });
      if (result.status === "INDEXED") {
        setIndexingDocId(null);
        return;
      }
      await pollIndexStatus(result.documentId, () => setIndexingDocId(null));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao indexar");
      setIndexingDocId(null);
    }
  }

  async function handleIndexAllPncp() {
    const docs = (lic?.documentos ?? []).filter(
      (d) => d.fonte === "pncp" && d.url && d.nome && d.status !== "INDEXED",
    );
    if (!docs.length) {
      toast.message("Nenhum documento PNCP pendente de indexação");
      return;
    }
    setIndexing(true);
    try {
      const result = await documentsApi.indexPncp({
        licitacaoId: id,
        documentos: docs.map((d) => ({
          nome: d.nome!,
          url: d.url!,
          pncpDocId: d.pncpDocId ?? d.id,
          tipo: d.tipo,
        })),
      });
      toast.success(`${result.indexed} documento(s) processado(s) para RAG`);
      queryClient.invalidateQueries({ queryKey: ["licitacoes", id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao indexar documentos");
    } finally {
      setIndexing(false);
    }
  }

  function resolveDocOpenUrl(doc: {
    id: string;
    url?: string;
    pncpDocId?: string;
    fonte?: "pncp" | "upload";
  }): string | undefined {
    if (doc.url) return doc.url;
    if (doc.fonte === "upload") return undefined;

    const docSeq = resolvePncpArquivoSeq(doc);
    if (!docSeq || !lic) return undefined;

    return (
      buildPncpDownloadUrl({
        cnpj: lic.orgao?.cnpj,
        ano: lic.anoCompra,
        pncpId: lic.pncpId,
        docSeq,
      }) ?? undefined
    );
  }

  async function handleDownload(doc: {
    id: string;
    nome?: string;
    url?: string;
    pncpDocId?: string;
    fonte?: "pncp" | "upload";
    hasStoredFile?: boolean;
  }) {
    const filename = doc.nome?.trim() || "documento.pdf";
    const canUseStorage = Boolean(doc.hasStoredFile && !doc.id.startsWith("pncp-"));
    const openUrl = resolveDocOpenUrl(doc);

    setDownloadingDocId(doc.id);
    try {
      let blob: Blob | null = null;

      if (canUseStorage) {
        try {
          blob = await documentsApi.download(doc.id);
        } catch {
          blob = null;
        }
      }

      if (!blob && openUrl) {
        blob = await documentsApi.downloadRemote(openUrl, filename);
      }

      if (!blob) {
        toast.error("Arquivo indisponível para download");
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      triggerBrowserDownload(objectUrl, filename);
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao baixar arquivo");
    } finally {
      setDownloadingDocId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!lic) {
    return <p className="text-zinc-500">Licitação não encontrada.</p>;
  }

  const resumo = resumoMutation.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/licitacoes">
              <ArrowLeft className="mr-1 h-4 w-4" />
              Voltar
            </Link>
          </Button>
          <h1 className="text-2xl font-bold">{lic.objeto}</h1>
          <div className="flex flex-wrap gap-2">
            {lic.uf && <Badge>{lic.uf}</Badge>}
            {lic.modalidade && <Badge variant="outline">{lic.modalidade}</Badge>}
            {lic.situacao && <Badge variant="outline">{lic.situacao}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAnalyst && (
            <>
              <Button
                variant="outline"
                onClick={() => favoriteMutation.mutate()}
                disabled={favoriteMutation.isPending}
              >
                <Heart className="mr-2 h-4 w-4" />
                Favoritar
              </Button>
              <Button
                onClick={() => resumoMutation.mutate()}
                disabled={resumoMutation.isPending}
              >
                {resumoMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                Gerar resumo IA
              </Button>
            </>
          )}
          <Button variant="secondary" onClick={() => chatMutation.mutate()} disabled={chatMutation.isPending}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Abrir chat
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-zinc-500">Valor estimado</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">
            {lic.valorEstimado != null ? formatCurrency(lic.valorEstimado) : "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-zinc-500">Publicação</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">{formatDate(lic.dataPublicacao)}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-zinc-500">Abertura</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">{formatDate(lic.dataAbertura)}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-zinc-500">Encerramento</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">
            {lic.dataEncerramento ? formatDate(lic.dataEncerramento) : "—"}
          </CardContent>
        </Card>
      </div>

      {(lic.orgao?.nome || lic.unidade?.nome || lic.municipio) && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-zinc-500">Órgão</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="font-semibold">{lic.orgao?.nome ?? "—"}</p>
              {lic.orgao?.cnpj && (
                <p className="text-sm text-zinc-600">CNPJ {formatCnpj(lic.orgao.cnpj)}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {lic.orgao?.esfera && (
                  <Badge variant="outline">{ESFERA[lic.orgao.esfera] ?? lic.orgao.esfera}</Badge>
                )}
                {lic.orgao?.poder && (
                  <Badge variant="outline">{PODER[lic.orgao.poder] ?? lic.orgao.poder}</Badge>
                )}
                {lic.srp != null && (
                  <Badge variant="outline">{lic.srp ? "SRP" : "Compra pontual"}</Badge>
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-zinc-500">Unidade / Local</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="font-semibold">{lic.unidade?.nome ?? "—"}</p>
              <p className="text-sm text-zinc-600">
                {[lic.municipio ?? lic.unidade?.municipio, lic.uf ?? lic.unidade?.uf]
                  .filter(Boolean)
                  .join(" / ") || "—"}
              </p>
              {lic.numeroCompra && (
                <p className="text-sm text-zinc-600">Compra {lic.numeroCompra}</p>
              )}
              {lic.processo && (
                <p className="text-sm text-zinc-600">Processo {lic.processo}</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="detalhes">
        <TabsList>
          <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
          <TabsTrigger value="resumo">Resumo IA</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="busca">Busca no edital</TabsTrigger>
        </TabsList>

        <TabsContent value="detalhes">
          <Card>
            <CardContent className="pt-6">
              <dl>
                <DetailRow label="ID PNCP" value={lic.pncpId} />
                <DetailRow label="Nº compra" value={lic.numeroCompra} />
                <DetailRow label="Ano" value={lic.anoCompra} />
                <DetailRow label="Processo" value={lic.processo} />
                <DetailRow label="Modalidade" value={lic.modalidade} />
                <DetailRow label="Modo de disputa" value={lic.modoDisputa} />
                <DetailRow label="Instrumento" value={lic.tipoInstrumento} />
                <DetailRow label="Situação" value={lic.situacao} />
                <DetailRow
                  label="Registro de preços"
                  value={lic.srp == null ? undefined : lic.srp ? "Sim (SRP)" : "Não"}
                />
                <DetailRow label="Amparo legal" value={lic.amparoLegal} />
                <DetailRow label="Sistema origem" value={lic.usuarioNome} />
                <DetailRow
                  label="Complementar"
                  value={lic.informacaoComplementar}
                />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {lic.linkPncp && (
                  <Button asChild variant="outline" size="sm">
                    <a href={lic.linkPncp} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Ver no PNCP
                    </a>
                  </Button>
                )}
                {lic.linkSistemaOrigem && (
                  <Button asChild variant="outline" size="sm">
                    <a href={lic.linkSistemaOrigem} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Sistema de origem
                    </a>
                  </Button>
                )}
                {lic.linkProcessoEletronico && (
                  <Button asChild variant="outline" size="sm">
                    <a href={lic.linkProcessoEletronico} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Processo eletrônico
                    </a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="resumo">
          <Card>
            <CardContent className="pt-6">
              {!resumo && !resumoMutation.isPending && (
                <p className="text-zinc-500">
                  {canAnalyst
                    ? 'Clique em "Gerar resumo IA" para obter análise executiva.'
                    : "Solicite a um analista para gerar o resumo."}
                </p>
              )}
              {resumoMutation.isPending && (
                <div className="flex items-center gap-2 text-zinc-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando resumo com IA...
                </div>
              )}
              {resumo && (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold">Objeto</h3>
                    <p className="text-sm text-zinc-600">{resumo.objeto}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge
                      className={
                        resumo.risco === "ALTO"
                          ? "bg-red-100 text-red-800"
                          : resumo.risco === "MEDIO"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                      }
                    >
                      Risco {resumo.risco}
                    </Badge>
                    {resumo.categorias.map((c) => (
                      <Badge key={c} variant="outline">
                        {c}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-sm text-zinc-600">{resumo.riscoJustificativa}</p>
                  {resumo.exigencias.length > 0 && (
                    <div>
                      <h3 className="font-semibold">Exigências</h3>
                      <ul className="list-disc pl-5 text-sm text-zinc-600">
                        {resumo.exigencias.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {resumo.checklist.length > 0 && (
                    <div>
                      <h3 className="font-semibold">Checklist de habilitação</h3>
                      <ul className="space-y-1 text-sm">
                        {resumo.checklist.map((c) => (
                          <li key={c.item} className="flex items-center gap-2">
                            <Badge variant={c.obrigatorio ? "default" : "outline"}>
                              {c.obrigatorio ? "Obrigatório" : "Opcional"}
                            </Badge>
                            {c.item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documentos">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-zinc-500">
                  Indexe os documentos no RAG para perguntar no chat. Oficiais do PNCP
                  {lic.documentos?.some((d) => d.fonte === "pncp")
                    ? ` (${lic.documentos.filter((d) => d.fonte === "pncp").length})`
                    : ""}
                  .
                </p>
                {canAnalyst && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => void handleIndexAllPncp()}
                      disabled={indexing || indexingDocId != null}
                    >
                      {indexing ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Database className="mr-2 h-4 w-4" />
                      )}
                      Indexar no RAG
                    </Button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUpload(file);
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="mr-2 h-4 w-4" />
                      )}
                      Upload PDF
                    </Button>
                  </div>
                )}
              </div>
              {lic.documentos?.length ? (
                <ul className="space-y-2">
                  {lic.documentos.map((doc) => {
                    const openUrl = resolveDocOpenUrl(doc);
                    const canDownload = Boolean(doc.hasStoredFile || openUrl);
                    return (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-medium">{doc.nome}</p>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline">
                            {doc.fonte === "pncp" ? "PNCP" : "Upload"}
                          </Badge>
                          {doc.tipo && <Badge variant="outline">{doc.tipo}</Badge>}
                          <Badge
                            variant={doc.status === "INDEXED" ? "default" : "outline"}
                          >
                            {doc.status === "INDEXED"
                              ? "Indexado"
                              : doc.status === "PENDING" || doc.status === "PROCESSING"
                                ? "Indexando…"
                                : doc.status === "FAILED"
                                  ? "Falhou"
                                  : "Não indexado"}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!canDownload || downloadingDocId === doc.id}
                          onClick={() => void handleDownload(doc)}
                        >
                          {downloadingDocId === doc.id ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="mr-2 h-4 w-4" />
                          )}
                          Baixar
                        </Button>
                        {openUrl ? (
                          <Button asChild variant="outline" size="sm">
                            <a href={openUrl} target="_blank" rel="noreferrer">
                              <ExternalLink className="mr-2 h-4 w-4" />
                              Abrir
                            </a>
                          </Button>
                        ) : null}
                        {canAnalyst && openUrl && doc.status !== "INDEXED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={indexing || indexingDocId === doc.id}
                            onClick={() =>
                              void handleIndexDoc({
                                ...doc,
                                url: openUrl,
                              })
                            }
                          >
                            {indexingDocId === doc.id ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Database className="mr-2 h-4 w-4" />
                            )}
                            Indexar
                          </Button>
                        )}
                      </div>
                    </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-zinc-500">
                  Nenhum documento encontrado no PNCP para esta contratação.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="busca">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (searchQ.trim()) searchMutation.mutate(searchQ.trim());
                }}
              >
                <Input
                  placeholder="Pergunte sobre o edital..."
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                />
                <Button type="submit" disabled={searchMutation.isPending}>
                  Buscar
                </Button>
              </form>
              {searchMutation.data?.map((r, i) => (
                <div key={`${r.documentId}-${i}`} className="rounded-lg border p-3 text-sm">
                  <p className="mb-1 text-xs text-zinc-500">
                    Doc {r.documentId}
                    {r.page ? ` · p.${r.page}` : ""} · score {r.score.toFixed(2)}
                  </p>
                  <p className="text-zinc-700">{r.content}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
