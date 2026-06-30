"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CreditCard,
  FileSearch,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLogout } from "@/components/providers/auth-provider";
import { useAuth } from "@/hooks/use-auth";
import { ROLE_LABELS, Role, hasMinimumRole } from "@/lib/auth/rbac";
import { cn } from "@/lib/utils";
import { TrialBanner } from "@/components/trial-banner";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, role: Role.USER },
  { href: "/licitacoes", label: "Licitações", icon: FileSearch, role: Role.USER },
  { href: "/alertas", label: "Alertas", icon: AlertTriangle, role: Role.ANALYST },
  { href: "/chat", label: "Chat IA", icon: MessageSquare, role: Role.USER },
  { href: "/billing", label: "Billing", icon: CreditCard, role: Role.USER },
  { href: "/configuracoes", label: "Configurações", icon: Settings, role: Role.USER },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const logout = useLogout();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = navItems.filter((item) => user && hasMinimumRole(user.role, item.role));

  const NavContent = () => (
    <>
      <div className="flex items-center gap-2 px-4 py-6">
        <Sparkles className="h-6 w-6 text-emerald-600" />
        <div>
          <p className="font-semibold">LicitaMais AI</p>
          <p className="text-xs text-zinc-500">Monitoramento PNCP</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-zinc-200 p-4">
        <div className="mb-3">
          <p className="truncate text-sm font-medium">{user?.name ?? user?.email}</p>
          <Badge variant="outline" className="mt-1">
            {ROLE_LABELS[user?.role as Role] ?? user?.role}
          </Badge>
        </div>
        <Button variant="outline" className="w-full" onClick={() => logout()}>
          Sair
        </Button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 flex-col border-r border-zinc-200 bg-white lg:flex">
        <NavContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-64 flex-col bg-white shadow-xl">
            <NavContent />
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 lg:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2 lg:hidden">
            <Sparkles className="h-5 w-5 text-emerald-600" />
            <span className="font-semibold">LicitaMais AI</span>
          </div>
          <div className="hidden items-center gap-2 text-sm text-zinc-500 lg:flex">
            <BarChart3 className="h-4 w-4" />
            Copiloto de inteligência comercial
          </div>
        </header>
        <TrialBanner />
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
