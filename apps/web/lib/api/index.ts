import { apiRequest } from "./client";
import type {
  AlertRule,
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
  Invoice,
  Licitacao,
  LoginInput,
  PaginatedResult,
  Plan,
  RegisterInput,
  ResumoIaResult,
  Subscription,
  Tenant,
  TenantMember,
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
};

export const dashboardApi = {
  getKpis: () => apiRequest<DashboardKpis>("/dashboard/kpis"),
};

export const licitacoesApi = {
  search: (filters: BuscarLicitacoesFilters) => {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.uf?.length) filters.uf.forEach((uf) => params.append("uf", uf));
    if (filters.valorMin != null) params.set("valorMin", String(filters.valorMin));
    if (filters.valorMax != null) params.set("valorMax", String(filters.valorMax));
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
};

export const documentsApi = {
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
  getStatus: (id: string) => apiRequest<DocumentStatus>(`/documents/${id}/status`),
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
};

export type { AuthResponse };
