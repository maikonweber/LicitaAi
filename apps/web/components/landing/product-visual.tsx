import { cn } from "@/lib/utils";

export function ProductVisual({ fillParent = true }: { fillParent?: boolean }) {
  return (
    <div
      className={cn(
        "landing-visual relative w-full overflow-hidden",
        fillParent && "h-full",
      )}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,rgba(16,185,129,0.28),transparent_45%),radial-gradient(ellipse_at_80%_0%,rgba(15,61,46,0.35),transparent_40%),linear-gradient(165deg,#071512_0%,#0d2a22_42%,#123d31_100%)]" />
      <div className="landing-grid absolute inset-0 opacity-40" />

      <div
        className={cn(
          "flex justify-center px-4 pt-16 sm:px-8 lg:px-16",
          fillParent ? "absolute inset-0 items-end pb-0" : "pb-10",
        )}
      >
        <div className="landing-float w-full max-w-5xl origin-bottom">
          <div className="overflow-hidden rounded-t-2xl border border-white/15 bg-[#0a1f1a]/90 shadow-[0_-24px_80px_rgba(0,0,0,0.35)] backdrop-blur-sm">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              <span className="ml-3 font-[family-name:var(--font-landing-sans)] text-xs tracking-wide text-emerald-100/70">
                Painel · Licitação #PNCP-2026-88421
              </span>
            </div>

            <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-4 border-b border-white/10 p-5 lg:border-b-0 lg:border-r">
                <p className="font-[family-name:var(--font-landing-display)] text-lg font-semibold text-white sm:text-xl">
                  Aquisição de equipamentos de TI — Prefeitura de Campinas/SP
                </p>
                <div className="flex flex-wrap gap-2 text-xs text-emerald-100/80">
                  <span className="rounded bg-emerald-400/15 px-2 py-1">Pregão eletrônico</span>
                  <span className="rounded bg-white/10 px-2 py-1">R$ 1,2 mi</span>
                  <span className="rounded bg-amber-300/15 px-2 py-1 text-amber-100">
                    Prazo em 4 dias
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="h-2 w-full rounded bg-white/10" />
                  <div className="h-2 w-[92%] rounded bg-white/10" />
                  <div className="h-2 w-[78%] rounded bg-white/10" />
                  <div className="h-2 w-[86%] rounded bg-white/10" />
                </div>
              </div>

              <div className="space-y-4 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300/80">
                  Resumo IA
                </p>
                <div className="space-y-3 text-sm leading-relaxed text-emerald-50/85">
                  <p>
                    Objeto alinhado ao CNAE de hardware. Exige Atestado de Capacidade Técnica e
                    garantia de 12 meses.
                  </p>
                  <p className="rounded-lg bg-emerald-400/10 px-3 py-2 text-emerald-100">
                    Match alto com seus filtros · risco jurídico baixo
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2.5">
                  <span className="text-emerald-300">✦</span>
                  <span className="truncate text-xs text-white/70">
                    Pergunte ao edital: “Quais documentos de habilitação?”
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {fillParent && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[var(--landing-bg)] to-transparent" />
      )}
    </div>
  );
}
