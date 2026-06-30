import { NextResponse } from "next/server";
import { getApiUrl } from "@/lib/auth/cookies";
import { handleAuthSuccess } from "@/lib/auth/server";
import type { AuthResponse } from "@/lib/api/types";

export async function POST(request: Request) {
  const body = await request.json();

  const response = await fetch(`${getApiUrl()}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    return NextResponse.json(error, { status: response.status });
  }

  const data = (await response.json()) as AuthResponse;
  return handleAuthSuccess(data);
}
