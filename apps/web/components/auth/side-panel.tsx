"use client";

import { usePathname } from "next/navigation";

const copy = {
  login: {
    title: "Bem-vindo de volta",
    body: "Acesse sua conta e continue acompanhando as licitações certas para o seu negócio.",
  },
  register: {
    title: "Nunca mais perca um edital",
    body: "Crie sua conta gratuita e deixe a LicitaMais vigiar o PNCP por você, com alertas e resumos com IA.",
  },
};

export function AuthSidePanel() {
  const pathname = usePathname();
  const variant = pathname?.startsWith("/register") ? "register" : "login";
  const { title, body } = copy[variant];

  return (
    <div className="landing-visual relative flex h-full flex-col justify-end overflow-hidden p-10 xl:p-14">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,rgba(16,185,129,0.28),transparent_45%),radial-gradient(ellipse_at_80%_0%,rgba(15,61,46,0.35),transparent_40%),linear-gradient(165deg,#071512_0%,#0d2a22_42%,#123d31_100%)]" />
      <div className="landing-grid absolute inset-0 opacity-40" />

      <div className="relative z-10 max-w-md">
        <h2 className="font-[family-name:var(--font-landing-display,inherit)] text-4xl font-bold leading-[1.05] tracking-tight text-white xl:text-5xl">
          {title}
        </h2>
        <p className="mt-4 text-base leading-relaxed text-emerald-100/75 xl:text-lg">{body}</p>
      </div>
    </div>
  );
}
