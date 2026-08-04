"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { chatApi } from "@/lib/api";
import { cn, formatDateTime } from "@/lib/utils";

export default function ChatSessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const queryClient = useQueryClient();
  const bottomRef = useRef<HTMLDivElement>(null);
  const [question, setQuestion] = useState("");

  const { data: messages, isLoading } = useQuery({
    queryKey: ["chat", sessionId, "messages"],
    queryFn: () => chatApi.listMessages(sessionId),
    refetchInterval: false,
  });

  const askMutation = useMutation({
    mutationFn: (q: string) => chatApi.ask(sessionId, q),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat", sessionId, "messages"] });
      setQuestion("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, askMutation.isPending]);

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <div className="mb-4 flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/chat">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Conversas
          </Link>
        </Button>
      </div>

      <Card className="flex flex-1 flex-col overflow-hidden">
        <CardContent className="flex flex-1 flex-col p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {isLoading && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
              </div>
            )}
            {!isLoading && !messages?.length && (
              <div className="space-y-2 py-8 text-center text-sm text-zinc-500">
                <p>Faça uma pergunta sobre os documentos indexados.</p>
                <p className="text-xs">
                  Se ainda não indexou, abra a licitação → aba Documentos →{" "}
                  <span className="font-medium text-zinc-700">Indexar no RAG</span>.
                </p>
              </div>
            )}
            {messages?.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "max-w-[85%] rounded-lg px-4 py-3 text-sm",
                  msg.role === "user"
                    ? "ml-auto bg-zinc-900 text-white"
                    : "bg-zinc-100 text-zinc-800",
                )}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                {msg.citations?.length ? (
                  <div className="mt-2 space-y-1 border-t border-zinc-200 pt-2 text-xs opacity-80">
                    {msg.citations.map((c, i) => (
                      <p key={i}>
                        [{i + 1}] Doc {c.documentId}
                        {c.page ? ` p.${c.page}` : ""}: {c.trecho.slice(0, 120)}...
                      </p>
                    ))}
                  </div>
                ) : null}
                <p className="mt-1 text-xs opacity-60">{formatDateTime(msg.createdAt)}</p>
              </div>
            ))}
            {askMutation.isPending && (
              <div className="flex items-center gap-2 text-sm text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                IA está respondendo...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            className="flex gap-2 border-t border-zinc-200 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) askMutation.mutate(question.trim());
            }}
          >
            <Input
              placeholder="Pergunte sobre o edital..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={askMutation.isPending}
            />
            <Button type="submit" disabled={askMutation.isPending || !question.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
