"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  CreditCard,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLogout } from "@/components/providers/auth-provider";
import { useAuth } from "@/hooks/use-auth";
import { ROLE_LABELS, Role, hasMinimumRole } from "@/lib/auth/rbac";
import { cn } from "@/lib/utils";
import { TrialBanner } from "@/components/trial-banner";

const SIDEBAR_COLLAPSED_STORAGE_KEY = "licitamais_sidebar_collapsed";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  role: Role;
  /** When true, users lacking the required role still see the item, rendered as a locked "Premium" entry. */
  lockable?: boolean;
};

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, role: Role.MANAGER },
  { href: "/licitacoes", label: "Licitações", icon: FileSearch, role: Role.USER },
  { href: "/alertas", label: "Alertas", icon: AlertTriangle, role: Role.ANALYST, lockable: true },
  { href: "/chat", label: "Chat IA", icon: MessageSquare, role: Role.USER },
  { href: "/billing", label: "Billing", icon: CreditCard, role: Role.USER },
  { href: "/configuracoes", label: "Configurações", icon: Settings, role: Role.USER },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const logout = useLogout();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true";
  });

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed));
  }, [collapsed]);

  const visibleNav = navItems
    .filter((item) => user && (hasMinimumRole(user.role, item.role) || item.lockable))
    .map((item) => ({
      ...item,
      locked: Boolean(user && !hasMinimumRole(user.role, item.role)),
    }));

  const NavContent = ({ isDesktop = false }: { isDesktop?: boolean }) => {
    const isCollapsed = isDesktop && collapsed;

    return (
      <>
        <div
          className={cn(
            "flex items-center gap-2 px-4 py-6",
            isCollapsed && "flex-col gap-3 px-2",
          )}
        >
          <Link href="/" className={cn("flex items-center gap-2", isCollapsed && "justify-center")}>
            <Image src="/logo-mark.png" alt="LicitaMais AI" width={32} height={32} className="h-8 w-8 shrink-0" />
            {!isCollapsed && (
              <div>
                <p className="font-semibold">LicitaMais AI</p>
                <p className="text-xs text-zinc-500">Monitoramento PNCP</p>
              </div>
            )}
          </Link>
          {isDesktop && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
              className={cn(
                "rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600",
                !isCollapsed && "ml-auto",
              )}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
        </div>
        <nav className={cn("flex-1 space-y-1 px-3", isCollapsed && "px-2")}>
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);

            if (item.locked) {
              return (
                <div
                  key={item.href}
                  aria-disabled="true"
                  title="Disponível em planos superiores"
                  className={cn(
                    "flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-400",
                    isCollapsed && "justify-center px-2",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && (
                    <>
                      <span className="truncate">{item.label}</span>
                      <Badge className="ml-auto border-amber-200 bg-amber-100 text-amber-700">Premium</Badge>
                    </>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100",
                  isCollapsed && "justify-center px-2",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && item.label}
              </Link>
            );
          })}
        </nav>
        <div className={cn("border-t border-zinc-200 p-4", isCollapsed && "p-2")}>
          {!isCollapsed && (
            <div className="mb-3">
              <p className="truncate text-sm font-medium">{user?.name ?? user?.email}</p>
              <Badge variant="outline" className="mt-1">
                {ROLE_LABELS[user?.role as Role] ?? user?.role}
              </Badge>
            </div>
          )}
          {isCollapsed ? (
            <Button
              variant="outline"
              size="icon"
              className="w-full"
              onClick={() => logout()}
              aria-label="Sair"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => logout()}>
              Sair
            </Button>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "hidden flex-col border-r border-zinc-200 bg-white transition-all duration-200 lg:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <NavContent isDesktop />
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
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <Link href="/" className="flex items-center gap-2">
            <Image src="/logo-mark.png" alt="LicitaMais AI" width={28} height={28} className="h-7 w-7 shrink-0" />
            <span className="font-semibold">LicitaMais AI</span>
          </Link>
        </header>
        <TrialBanner />
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
