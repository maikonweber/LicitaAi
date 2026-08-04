import type { ApiProblem } from "./types";

export class ApiError extends Error {
  status: number;
  problem?: ApiProblem;

  constructor(message: string, status: number, problem?: ApiProblem) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }
}

export function getApiBaseUrl() {
  if (typeof window === "undefined") {
    return process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/v1";
  }
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/v1";
}

async function parseError(response: Response): Promise<ApiError> {
  let problem: ApiProblem | undefined;
  try {
    problem = (await response.json()) as ApiProblem;
  } catch {
    problem = undefined;
  }

  const detail = problem?.detail;
  const messageField = problem?.message;
  const message =
    detail ??
    (Array.isArray(messageField) ? messageField.join(", ") : messageField) ??
    problem?.title ??
    `Erro ${response.status}`;

  return new ApiError(message, response.status, problem);
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", { method: "POST", credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { accessToken: string; user: unknown };
        const { useAuthStore } = await import("@/lib/auth/store");
        useAuthStore.getState().setAuth(data.accessToken, data.user as never);
        return data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  accessToken?: string | null;
  skipAuth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, accessToken, skipAuth, headers, ...rest } = options;
  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const doFetch = async (token?: string | null) => {
    const requestHeaders = new Headers(headers);
    if (body !== undefined && !(body instanceof FormData)) {
      requestHeaders.set("Content-Type", "application/json");
    }
    if (!skipAuth && token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }

    return fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  };

  let token = accessToken;
  if (!skipAuth && token === undefined) {
    const { useAuthStore } = await import("@/lib/auth/store");
    token = useAuthStore.getState().accessToken;
  }

  let response = await doFetch(token);

  if (response.status === 401 && !skipAuth) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await doFetch(newToken);
    }
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  // Nest often returns 200 with an empty body for void handlers (e.g. favorite).
  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text.trim()) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Resposta inválida da API", response.status);
  }
}

/** Authenticated binary download (PDF etc.) with the same token refresh as apiRequest. */
export async function apiDownload(
  path: string,
  options: { accessToken?: string | null; skipAuth?: boolean; headers?: HeadersInit } = {},
): Promise<Blob> {
  const { accessToken, skipAuth, headers } = options;
  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const doFetch = async (token?: string | null) => {
    const requestHeaders = new Headers(headers);
    if (!skipAuth && token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }
    return fetch(url, { headers: requestHeaders });
  };

  let token = accessToken;
  if (!skipAuth && token === undefined) {
    const { useAuthStore } = await import("@/lib/auth/store");
    token = useAuthStore.getState().accessToken;
  }

  let response = await doFetch(token);

  if (response.status === 401 && !skipAuth) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await doFetch(newToken);
    }
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  return response.blob();
}
