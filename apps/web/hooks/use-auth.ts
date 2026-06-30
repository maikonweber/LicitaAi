"use client";

import { useAuthStore } from "@/lib/auth/store";
import { hasMinimumRole, Role } from "@/lib/auth/rbac";

export function useCan(required: Role) {
  const user = useAuthStore((s) => s.user);
  if (!user) return false;
  return hasMinimumRole(user.role, required);
}

export function useAuth() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = Boolean(accessToken && user);
  return { accessToken, user, isAuthenticated };
}
