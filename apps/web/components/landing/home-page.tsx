import Image from "next/image";
import Link from "next/link";
import { LandingJsonLd } from "@/components/landing/json-ld";
import { ProductVisual } from "@/components/landing/product-visual";
import { siteConfig } from "@/lib/site";

const steps = [
  {
    title: "Encontrar",
    body: "Monitoramos o PNCP e cruzamos CNAE, palavras-chave, UF e valor com o perfil da sua empresa.",
  },
  {
    title: "Entender",
    body: "A IA gera resumo executivo, checklist de habilitação e leitura de risco antes do prazo apertar.",
  },
  {
    title: "Agir",
    body: "Alertas chegam a tempo e o chat responde perguntas direto nos PDFs do edital.",
  },
];

const capabilities = [
  {
    title: "Monitoramento PNCP",
    body: "Sincronização contínua de editais, itens, órgãos e documentos oficiais.",
  },
  {
    title: "Resumos com IA",
    body: "Objeto, exigências, prazos e pontos de atenção em linguagem comercial.",
  },
  {
    title: "Alertas personalizados",
    body: "Regras por segmento, região e valor — sem garimpar portal o dia inteiro.",
  },
  {
    title: "Chat com o edital",
    body: "RAG sobre os PDFs: pergunte habilitação, garantias e critérios de julgamento.",
  },
  {
    title: "MCP para agentes",
    body: "Exponha busca, alertas e documentos ao Cursor/Claude com Authorization gerada na conta.",
  },
];

const plans = [
  {
    name: "Free",
    price: "R$ 0",
    detail: "1 assento · 1 alerta · experimente o fluxo completo",
  },
  {
    name: "Starter",
    price: "R$ 99",
    detail: "3 assentos · 5 alertas · 100 mil tokens de IA / mês",
    featured: true,
  },
  {
    name: "Pro",
    price: "R$ 299",
    detail: "10 assentos · 25 alertas · WhatsApp e Telegram",
  },
];

export function HomePage() {
  return (
    <>
      <LandingJsonLd />

      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 font-[family-name:var(--font-landing-display)] text-lg font-semibold tracking-tight text-white"
          >
            <Image src="/logo-mark.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0" priority />
            {siteConfig.name}
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href={siteConfig.links.login}
              className="flex h-11 items-center rounded-md px-3 text-sm text-emerald-50/85 transition hover:text-white"
            >
              Entrar
            </Link>
            <Link
              href={siteConfig.links.register}
              className="flex h-11 items-center rounded-md bg-emerald-400 px-3.5 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
            >
              Começar grátis
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: one composition — brand, headline, sentence, CTAs, full-bleed visual */}
        <section className="relative overflow-hidden bg-[#071512] lg:min-h-[100svh] lg:bg-transparent">
          {/* Desktop: immersive full-bleed visual behind the text (plenty of vertical room) */}
          <div className="absolute inset-0 hidden lg:block">
            <ProductVisual />
          </div>

          <div className="relative z-10 mx-auto flex max-w-6xl flex-col justify-start px-5 pb-10 pt-28 sm:px-8 sm:pt-32 lg:min-h-[100svh] lg:pb-56 lg:pt-36">
            <h1 className="landing-reveal font-[family-name:var(--font-landing-display)] text-5xl font-bold leading-[0.95] tracking-tight text-white sm:text-6xl md:text-7xl lg:text-8xl">
              {siteConfig.name}
            </h1>
            <p
              data-speakable
              className="landing-reveal landing-reveal-delay-1 mt-6 max-w-xl font-[family-name:var(--font-landing-display)] text-2xl font-medium leading-snug tracking-tight text-emerald-50 sm:text-3xl"
            >
              {siteConfig.tagline}
            </p>
            <p
              data-speakable
              className="landing-reveal landing-reveal-delay-2 mt-4 max-w-lg text-base leading-relaxed text-emerald-100/75 sm:text-lg"
            >
              Encontre as licitações certas, entenda o edital em minutos e aja antes do prazo.
            </p>
            <div className="landing-reveal landing-reveal-delay-3 mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={siteConfig.links.register}
                className="landing-cta inline-flex h-12 items-center rounded-md bg-emerald-400 px-6 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
              >
                Começar grátis
              </Link>
              <Link
                href="#como-funciona"
                className="inline-flex h-12 items-center rounded-md border border-white/25 bg-white/5 px-6 text-sm font-medium text-white backdrop-blur-sm transition hover:border-white/40 hover:bg-white/10"
              >
                Como funciona
              </Link>
            </div>
          </div>

          {/* Mobile/tablet: visual shown in normal flow below the text, never overlapping it.
              Natural height (not a guessed fixed value) since the card's internal grid
              collapses to a single stacked column below lg and is taller than on desktop. */}
          <div className="relative lg:hidden">
            <ProductVisual fillParent={false} />
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 className="max-w-2xl font-[family-name:var(--font-landing-display)] text-3xl font-semibold tracking-tight sm:text-4xl">
              Do edital bruto à decisão comercial
            </h2>
            <p className="mt-3 max-w-xl text-base text-[var(--landing-muted)] sm:text-lg">
              Três movimentos que substituem planilha, PDF interminável e medo de perder prazo.
            </p>
            <ol className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {steps.map((step, index) => (
                <li key={step.title} className="relative">
                  <span className="font-[family-name:var(--font-landing-display)] text-5xl font-bold text-emerald-700/20">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-3 font-[family-name:var(--font-landing-display)] text-xl font-semibold">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[var(--landing-muted)] leading-relaxed">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-y border-emerald-950/8 bg-[linear-gradient(180deg,rgba(16,185,129,0.06),transparent_40%),var(--landing-bg)] px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 className="max-w-2xl font-[family-name:var(--font-landing-display)] text-3xl font-semibold tracking-tight sm:text-4xl">
              Feito para quem vive de licitação
            </h2>
            <p className="mt-3 max-w-xl text-base text-[var(--landing-muted)] sm:text-lg">
              Captação, pré-vendas e operações que precisam cobrir o PNCP sem aumentar headcount.
            </p>
            <ul className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2">
              {capabilities.map((item) => (
                <li key={item.title} className="border-t border-emerald-950/10 pt-6">
                  <h3 className="font-[family-name:var(--font-landing-display)] text-xl font-semibold">
                    {item.title}
                  </h3>
                  <p className="mt-2 max-w-md text-[var(--landing-muted)] leading-relaxed">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="mcp" className="scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 className="max-w-2xl font-[family-name:var(--font-landing-display)] text-3xl font-semibold tracking-tight sm:text-4xl">
              MCP — LicitaMais no seu agente de IA
            </h2>
            <p className="mt-3 max-w-xl text-base text-[var(--landing-muted)] sm:text-lg">
              Conecte Cursor ou Claude ao PNCP da sua conta: busque editais, leia documentos e
              dispare alertas via Model Context Protocol.
            </p>
            <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
              <ol className="space-y-6">
                <li>
                  <p className="font-[family-name:var(--font-landing-display)] text-lg font-semibold">
                    1. Gere a Authorization
                  </p>
                  <p className="mt-1 text-[var(--landing-muted)] leading-relaxed">
                    Em Configurações, clique em <strong className="font-medium text-[var(--landing-ink)]">Gerar Authorization</strong> e
                    copie o valor <code className="text-sm">Bearer lm_…</code>.
                  </p>
                </li>
                <li>
                  <p className="font-[family-name:var(--font-landing-display)] text-lg font-semibold">
                    2. Aponte o cliente MCP
                  </p>
                  <p className="mt-1 text-[var(--landing-muted)] leading-relaxed">
                    Use o endpoint{" "}
                    <code className="break-all text-sm">{siteConfig.url}/api/mcp</code> com o header
                    Authorization gerado.
                  </p>
                </li>
                <li>
                  <p className="font-[family-name:var(--font-landing-display)] text-lg font-semibold">
                    3. Pergunte ao agente
                  </p>
                  <p className="mt-1 text-[var(--landing-muted)] leading-relaxed">
                    Tools prontas: buscar licitações, detalhe do edital, alertas, keywords, RAG e
                    resumo com IA.
                  </p>
                </li>
              </ol>
              <div className="rounded-2xl bg-emerald-950 px-5 py-5 text-emerald-50 sm:px-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
                  Cursor · mcp.json
                </p>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-emerald-100/90">{`{
  "mcpServers": {
    "licitamais": {
      "url": "${siteConfig.url}/api/mcp",
      "headers": {
        "Authorization": "Bearer lm_…"
      }
    }
  }
}`}</pre>
                <Link
                  href={siteConfig.links.register}
                  className="mt-5 inline-flex h-11 items-center rounded-md bg-emerald-400 px-4 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
                >
                  Criar conta e gerar token
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section id="planos" className="scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-[family-name:var(--font-landing-display)] text-3xl font-semibold tracking-tight sm:text-4xl">
              Planos que acompanham o pipeline
            </h2>
            <p className="mt-3 max-w-xl text-base text-[var(--landing-muted)] sm:text-lg">
              Comece no Free. Escalone quando os alertas e a IA virarem rotina do time.
            </p>
            <ul className="mt-12 divide-y divide-emerald-950/10 border-y border-emerald-950/10">
              {plans.map((plan) => (
                <li
                  key={plan.name}
                  className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-3">
                      <h3 className="font-[family-name:var(--font-landing-display)] text-xl font-semibold">
                        {plan.name}
                      </h3>
                      {"featured" in plan && plan.featured ? (
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                          Mais escolhido
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-[var(--landing-muted)]">{plan.detail}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <p className="font-[family-name:var(--font-landing-display)] text-2xl font-semibold tabular-nums">
                      {plan.price}
                      <span className="text-sm font-normal text-[var(--landing-muted)]">/mês</span>
                    </p>
                    <Link
                      href={siteConfig.links.register}
                      className="inline-flex h-11 items-center rounded-md bg-emerald-950 px-4 text-sm font-medium text-emerald-50 transition hover:bg-emerald-900"
                    >
                      Assinar
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="px-5 pb-20 sm:px-8 sm:pb-28">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#071512_0%,#0f3d31_55%,#146b52_100%)] px-8 py-14 sm:px-14 sm:py-16">
            <h2 className="max-w-xl font-[family-name:var(--font-landing-display)] text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Pare de perder edital por falta de tempo
            </h2>
            <p className="mt-3 max-w-lg text-emerald-100/75">
              Crie sua conta, configure o primeiro alerta e deixe a LicitaMais vigiar o PNCP por
              você.
            </p>
            <div className="mt-8">
              <Link
                href={siteConfig.links.register}
                className="landing-cta inline-flex h-12 items-center rounded-md bg-emerald-400 px-6 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
              >
                Criar conta gratuita
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-emerald-950/10 px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 font-[family-name:var(--font-landing-display)] text-lg font-semibold">
              <Image src="/logo-mark.png" alt="" width={28} height={28} className="h-7 w-7 shrink-0" />
              {siteConfig.name}
            </p>
            <p className="mt-1 max-w-sm text-sm text-[var(--landing-muted)]">
              Inteligência para licitações públicas brasileiras · MutterCorp
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--landing-muted)]">
            <Link href={siteConfig.links.login} className="hover:text-[var(--landing-ink)]">
              Entrar
            </Link>
            <Link href={siteConfig.links.register} className="hover:text-[var(--landing-ink)]">
              Cadastro
            </Link>
            <Link href="#planos" className="hover:text-[var(--landing-ink)]">
              Planos
            </Link>
            <Link href="#mcp" className="hover:text-[var(--landing-ink)]">
              MCP
            </Link>
            <a
              href="https://muttercorp.com.br"
              className="hover:text-[var(--landing-ink)]"
              rel="noopener noreferrer"
              target="_blank"
            >
              MutterCorp
            </a>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-xs text-[var(--landing-muted)]">
          © {new Date().getFullYear()} {siteConfig.shortName}. Todos os direitos reservados.
        </p>
      </footer>
    </>
  );
}
