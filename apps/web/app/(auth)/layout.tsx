import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 p-4">
      <div className="mb-8 flex items-center gap-2">
        <Sparkles className="h-8 w-8 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-bold">LicitaMais AI</h1>
          <p className="text-sm text-zinc-500">Inteligência para licitações públicas</p>
        </div>
      </div>
      <div className="w-full max-w-md">{children}</div>
      <p className="mt-8 text-center text-sm text-zinc-500">
        <Link href="/billing" className="underline hover:text-zinc-700">
          Ver planos disponíveis
        </Link>
      </p>
    </div>
  );
}
