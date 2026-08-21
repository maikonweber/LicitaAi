import { apiDownload, apiRequest } from "./client";
import type {
  AlertRule,
  AiUsageRecord,
  AuthResponse,
  BillablePlanId,
  BuscarLicitacoesFilters,
  ChatAnswer,
  ChatMessage,
  ChatSession,
  CriarAlertaInput,
  DashboardKpis,
  DocumentSearchResult,
  DocumentStatus,
  IndexedDocument,
  Invoice,
  Licitacao,
  ListAiUsageFilters,
  ListDocumentsFilters,
  ListResumosFilters,
  LoginInput,
  NotificationChannels,
  PaginatedResult,
  Plan,
  RegisterInput,
  ResumoIaListItem,
  ResumoIaResult,
  Subscription,
  Tenant,
  TenantKeyword,
  TenantMember,
  ApiKeyListItem,
  ApiKeyCreated,
} from "./types";

export const authApi = {
  login: (input: LoginInput) =>
    fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      credentials: "include",
    }),
  register: (input: RegisterInput) =>
    fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      credentials: "include",
    }),
  logout: () =>
    fetch("/api/auth/logout", { method: "POST", credentials: "include" }),
  refresh: () =>
    fetch("/api/auth/refresh", { method: "POST", credentials: "include" }),
  forgotPassword: (email: string) =>
    apiRequest<{ success: boolean }>("/auth/forgot-password", {
      method: "POST",
      body: { email },
      skipAuth: true,
    }),
  resetPassword: (token: string, password: string) =>
    apiRequest<{ success: boolean }>("/auth/reset-password", {
      method: "POST",
      body: { token, password },
      skipAuth: true,
    }),
};

export const apiKeysApi = {
  list: () => apiRequest<ApiKeyListItem[]>("/auth/api-keys"),
  create: (input?: { name?: string; expiresInDays?: number }) =>
    apiRequest<ApiKeyCreated>("/auth/api-keys", { method: "POST", body: input ?? {} }),
  revoke: (id: string) =>
    apiRequest<{ success: boolean }>(`/auth/api-keys/${id}`, { method: "DELETE" }),
};

export const dashboardApi = {
  getKpis: () => apiRequest<DashboardKpis>("/dashboard/kpis"),
};

export const licitacoesApi = {
  search: (filters: BuscarLicitacoesFilters) => {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.uf?.length) filters.uf.forEach((uf) => params.append("uf", uf));
    if (filters.municipio) params.set("municipio", filters.municipio);
    if (filters.modalidade) params.set("modalidade", filters.modalidade);
    if (filters.situacao) params.set("situacao", filters.situacao);
    if (filters.valorMin != null) params.set("valorMin", String(filters.valorMin));
    if (filters.valorMax != null) params.set("valorMax", String(filters.valorMax));
    if (filters.publicadaDe) params.set("publicadaDe", filters.publicadaDe);
    if (filters.publicadaAte) params.set("publicadaAte", filters.publicadaAte);
    if (filters.cursor) params.set("cursor", filters.cursor);
    if (filters.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    return apiRequest<PaginatedResult<Licitacao>>(`/licitacoes${qs ? `?${qs}` : ""}`);
  },
  getById: (id: string) => apiRequest<Licitacao>(`/licitacoes/${id}`),
  favorite: (id: string) => apiRequest<void>(`/licitacoes/${id}/favorite`, { method: "POST" }),
};

export const alertsApi = {
  list: () => apiRequest<AlertRule[]>("/alerts"),
  create: (input: CriarAlertaInput) =>
    apiRequest<AlertRule>("/alerts", { method: "POST", body: input }),
};

export const aiApi = {
  gerarResumo: (licitacaoId: string) =>
    apiRequest<ResumoIaResult>(`/ai/licitacoes/${licitacaoId}/resumo`, { method: "POST" }),
  listUsage: (filters: ListAiUsageFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.feature) params.set("feature", filters.feature);
    if (filters.cursor) params.set("cursor", filters.cursor);
    if (filters.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    return apiRequest<PaginatedResult<AiUsageRecord>>(`/ai/usage${qs ? `?${qs}` : ""}`);
  },
  listResumos: (filters: ListResumosFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.cursor) params.set("cursor", filters.cursor);
    if (filters.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    return apiRequest<PaginatedResult<ResumoIaListItem>>(`/ai/resumos${qs ? `?${qs}` : ""}`);
  },
};

export const documentsApi = {
  list: (filters: ListDocumentsFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.cursor) params.set("cursor", filters.cursor);
    if (filters.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    return apiRequest<PaginatedResult<IndexedDocument>>(`/documents${qs ? `?${qs}` : ""}`);
  },
  search: (q: string, licitacaoId?: string) => {
    const params = new URLSearchParams({ q });
    if (licitacaoId) params.set("licitacaoId", licitacaoId);
    return apiRequest<DocumentSearchResult[]>(`/documents/search?${params}`);
  },
  upload: (file: File, nome: string, licitacaoId?: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("nome", nome);
    if (licitacaoId) form.append("licitacaoId", licitacaoId);
    return apiRequest<{ documentId: string; status: string }>("/documents/upload", {
      method: "POST",
      body: form,
    });
  },
  indexUrl: (input: {
    url: string;
    nome: string;
    licitacaoId?: string;
    pncpDocId?: string;
  }) =>
    apiRequest<{ documentId: string; status: string; mode?: string }>("/documents/index-url", {
      method: "POST",
      body: input,
    }),
  indexPncp: (input: {
    licitacaoId: string;
    documentos: Array<{ nome: string; url: string; pncpDocId?: string; tipo?: string }>;
  }) =>
    apiRequest<{ indexed: number; results: Array<{ documentId: string; status: string }> }>(
      "/documents/index-pncp",
      { method: "POST", body: input },
    ),
  getStatus: (id: string) => apiRequest<DocumentStatus>(`/documents/${id}/status`),
  download: (id: string) => apiDownload(`/documents/${id}/download`),
  downloadRemote: (url: string, nome?: string) => {
    const params = new URLSearchParams({ url });
    if (nome) params.set("nome", nome);
    return apiDownload(`/documents/remote-download?${params}`);
  },
};

export const chatApi = {
  createSession: (input: { licitacaoId?: string; title?: string }) =>
    apiRequest<ChatSession>("/chat/sessions", { method: "POST", body: input }),
  listMessages: (sessionId: string) =>
    apiRequest<ChatMessage[]>(`/chat/sessions/${sessionId}/messages`),
  ask: (sessionId: string, question: string) =>
    apiRequest<ChatAnswer>(`/chat/sessions/${sessionId}/messages`, {
      method: "POST",
      body: { question },
    }),
};

export const billingApi = {
  listPlans: () => apiRequest<Plan[]>("/billing/plans", { skipAuth: true }),
  getSubscription: () => apiRequest<Subscription>("/billing/subscription"),
  subscribe: (planId: BillablePlanId) =>
    apiRequest<{ checkoutUrl: string }>("/billing/subscribe", {
      method: "POST",
      body: { planId },
    }),
  cancel: () => apiRequest<void>("/billing/cancel", { method: "POST" }),
  listInvoices: () => apiRequest<Invoice[]>("/billing/invoices"),
};

export const tenantApi = {
  getMe: () => apiRequest<Tenant>("/tenants/me"),
  listMembers: () => apiRequest<TenantMember[]>("/tenants/me/members"),
  invite: (email: string, role: string) =>
    apiRequest<{ inviteId: string; token: string }>("/tenants/me/invites", {
      method: "POST",
      body: { email, role },
    }),
  updateNotificationChannels: (input: { discordWebhookUrl?: string | null }) =>
    apiRequest<NotificationChannels>("/tenants/me/notification-channels", {
      method: "PATCH",
      body: input,
    }),
};

export const keywordsApi = {
  list: () => apiRequest<TenantKeyword[]>("/keywords"),
  create: (input: { keyword: string; uf?: string }) =>
    apiRequest<TenantKeyword>("/keywords", { method: "POST", body: input }),
  update: (id: string, input: Partial<{ keyword: string; uf: string | null; active: boolean }>) =>
    apiRequest<TenantKeyword>(`/keywords/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) => apiRequest<{ success: boolean }>(`/keywords/${id}`, { method: "DELETE" }),
};

export const syncApi = {
  enqueueLicitacoes: () =>
    apiRequest<{ queued: boolean; jobId: string }>("/admin/sync/licitacoes", { method: "POST" }),
};

export type { AuthResponse };
