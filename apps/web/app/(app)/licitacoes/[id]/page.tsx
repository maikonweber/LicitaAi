"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Heart, Loader2, MessageSquare, Sparkles, Upload } from "lucide-react";
import { useRef, useState } from "react";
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

export default function LicitacaoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const canAnalyst = useCan(Role.ANALYST);
  const [searchQ, setSearchQ] = useState("");
  const [uploading, setUploading] = useState(false);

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

      const poll = async () => {
        const status = await documentsApi.getStatus(result.documentId);
        if (status.status === "INDEXED") {
          toast.success("Documento indexado com sucesso");
          setUploading(false);
          return;
        }
        if (status.status === "FAILED") {
          toast.error("Falha na indexação do documento");
          setUploading(false);
          return;
        }
        setTimeout(poll, 3000);
      };
      setTimeout(poll, 3000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro no upload");
      setUploading(false);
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

      <div className="grid gap-4 md:grid-cols-3">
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
      </div>

      <Tabs defaultValue="resumo">
        <TabsList>
          <TabsTrigger value="resumo">Resumo IA</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="busca">Busca no edital</TabsTrigger>
        </TabsList>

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
              {canAnalyst && (
                <div>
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
              {lic.documentos?.length ? (
                <ul className="space-y-2">
                  {lic.documentos.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between rounded-lg border p-3">
                      <span className="text-sm font-medium">{doc.nome}</span>
                      <Badge variant="outline">{doc.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-zinc-500">Nenhum documento vinculado.</p>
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
