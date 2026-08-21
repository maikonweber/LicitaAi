import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { AuthSidePanel } from "@/components/auth/side-panel";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-white">
      <div className="flex w-full flex-col lg:w-[46%] lg:min-w-[440px] xl:w-[40%]">
        <div className="px-6 pt-6 sm:px-10 sm:pt-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-zinc-500 transition hover:text-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-sm">
            <Link href="/" className="mb-10 flex items-center gap-2">
              <Image src="/logo-mark.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0" priority />
              <span className="font-semibold text-zinc-900">LicitaMais AI</span>
            </Link>

            {children}

            <p className="mt-8 text-center text-sm text-zinc-400">
              <Link href="/billing" className="underline hover:text-zinc-600">
                Ver planos disponíveis
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="relative hidden flex-1 lg:block">
        <AuthSidePanel />
      </div>
    </div>
  );
}
