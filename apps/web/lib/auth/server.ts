import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS, getApiUrl, REFRESH_COOKIE, SESSION_COOKIE } from "@/lib/auth/cookies";
import type { AuthResponse } from "@/lib/api/types";

async function setAuthCookies(data: AuthResponse) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "1", { ...AUTH_COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 7 });
  cookieStore.set(REFRESH_COOKIE, data.refreshToken, {
    ...AUTH_COOKIE_OPTIONS,
    maxAge: 60 * 60 * 24 * 7,
  });
}

async function clearAuthCookies() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(REFRESH_COOKIE);
}

export async function handleAuthSuccess(data: AuthResponse) {
  await setAuthCookies(data);
  return NextResponse.json({
    accessToken: data.accessToken,
    user: data.user,
  });
}

export async function handleRefresh() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  if (!refreshToken) {
    await clearAuthCookies();
    return NextResponse.json({ message: "Não autenticado" }, { status: 401 });
  }

  const response = await fetch(`${getApiUrl()}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    await clearAuthCookies();
    return NextResponse.json({ message: "Sessão expirada" }, { status: 401 });
  }

  const data = (await response.json()) as AuthResponse;
  await setAuthCookies(data);

  return NextResponse.json({
    accessToken: data.accessToken,
    user: data.user,
  });
}

export async function handleLogout() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  if (refreshToken) {
    await fetch(`${getApiUrl()}/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  }

  await clearAuthCookies();
  return NextResponse.json({ ok: true });
}
