"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/lib/auth/store";
import type { AuthUser } from "@/lib/api/types";

const publicPaths = ["/", "/login", "/register"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const setAuth = useAuthStore((s) => s.setAuth);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isPublic = publicPaths.some(
    (p) => p === pathname || (p !== "/" && pathname.startsWith(p)),
  );

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const res = await authApi.refresh();
        if (!res.ok) {
          if (!cancelled) clearAuth();
          return;
        }
        const data = (await res.json()) as { accessToken: string; user: AuthUser };
        if (!cancelled) {
          setAuth(data.accessToken, data.user);
        }
      } catch {
        if (!cancelled) clearAuth();
      } finally {
        if (!cancelled) setHydrated(true);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [clearAuth, setAuth, setHydrated]);

  if (!isHydrated && !isPublic) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
      </div>
    );
  }

  return <>{children}</>;
}

export function useLogout() {
  const clearAuth = useAuthStore((s) => s.clearAuth);

  return async () => {
    await authApi.logout();
    clearAuth();
    // Hard navigation on purpose: a client-side router.push("/login") can
    // reuse the App Router's cache for a previously-visited route instead of
    // re-hitting the server, so middleware never gets a chance to re-check
    // the now-cleared session cookie — the user ends up bounced right back
    // into the app instead of landing on the login screen.
    window.location.href = "/login";
  };
}
