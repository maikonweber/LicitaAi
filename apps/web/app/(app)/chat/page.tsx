"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { MessageSquare, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { chatApi } from "@/lib/api";
import type { ChatSession } from "@/lib/api/types";
import { formatDateTime } from "@/lib/utils";

const STORAGE_KEY = "licitamais_chat_sessions";

export default function ChatPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<ChatSession[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setSessions(JSON.parse(stored) as ChatSession[]);
    } catch {
      setSessions([]);
    }
  }, []);

  const createMutation = useMutation({
    mutationFn: () => chatApi.createSession({ title: "Nova conversa" }),
    onSuccess: (session) => {
      const updated = [session, ...sessions.filter((s) => s.id !== session.id)];
      setSessions(updated);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      router.push(`/chat/${session.id}`);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Chat IA</h1>
          <p className="text-zinc-500">Converse com seus editais usando RAG</p>
        </div>
        <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
          <Plus className="mr-2 h-4 w-4" />
          Nova conversa
        </Button>
      </div>

      {!sessions.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <MessageSquare className="mb-4 h-12 w-12 text-zinc-300" />
            <p className="text-zinc-500">Nenhuma conversa ainda. Crie uma nova ou abra o chat a partir de uma licitação.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {sessions.map((session) => (
            <Link key={session.id} href={`/chat/${session.id}`}>
              <Card className="transition-colors hover:bg-zinc-50">
                <CardHeader className="flex flex-row items-center gap-3 py-4">
                  <MessageSquare className="h-5 w-5 text-emerald-600" />
                  <div>
                    <CardTitle className="text-base">{session.title}</CardTitle>
                    <p className="text-xs text-zinc-500">{formatDateTime(session.createdAt)}</p>
                  </div>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
