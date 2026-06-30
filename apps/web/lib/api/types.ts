import type { Role } from "@/lib/auth/rbac";

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  tenantId: string;
  role: Role | string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  orgName: string;
}

export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  message?: string | string[];
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    nextCursor?: string;
    limit: number;
    total?: number;
  };
}

export interface Licitacao {
  id: string;
  pncpId: string;
  objeto: string;
  modalidade?: string;
  situacao?: string;
  valorEstimado?: number;
  uf?: string;
  municipio?: string;
  dataPublicacao: string;
  dataAbertura?: string;
  orgao?: { id: string; nome?: string };
  unidade?: { id: string; nome?: string };
  categoria?: { id: string; nome?: string };
  itens?: Array<{ id: string; descricao?: string; quantidade?: number }>;
  documentos?: Array<{ id: string; nome?: string; status?: string }>;
}

export interface BuscarLicitacoesFilters {
  q?: string;
  uf?: string[];
  valorMin?: number;
  valorMax?: number;
  cursor?: string;
  limit?: number;
}

export interface DashboardKpis {
  licitacoesMonitoradas: number;
  valorTotalEstimado: number;
  alertasAtivos: number;
  novosEditais30d: number;
  pdfsIndexados: number;
  consultasIa: number;
  custoIaUsd: number;
  resumosGerados: number;
}

export interface AlertRule {
  id: string;
  name: string;
  criteria: Record<string, unknown>;
  channels: string[];
  active: boolean;
  createdAt: string;
}

export interface CriarAlertaInput {
  name: string;
  criteria: Record<string, unknown>;
  channels: string[];
}

export interface ResumoIaResult {
  objeto: string;
  prazos: { abertura?: string; entrega?: string; vigencia?: string };
  valor: { estimado?: number; moeda: string };
  exigencias: string[];
  pontosCriticos: string[];
  checklist: { item: string; obrigatorio: boolean }[];
  categorias: string[];
  risco: "BAIXO" | "MEDIO" | "ALTO";
  riscoJustificativa: string;
}

export interface ChatSession {
  id: string;
  title: string;
  licitacaoId?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations?: Array<{ documentId: string; page?: number; trecho: string }>;
  createdAt: string;
}

export interface ChatAnswer {
  answer: string;
  citations: Array<{ documentId: string; page?: number; trecho: string }>;
}

export interface DocumentSearchResult {
  documentId: string;
  content: string;
  score: number;
  page?: number;
}

export interface DocumentStatus {
  id: string;
  nome: string;
  status: string;
  chunkCount?: number;
}

export interface Plan {
  id: string;
  name: string;
  priceCents: number;
  limits: PlanLimits;
  billable: boolean;
}

export interface PlanLimits {
  seats: number;
  alerts: number;
  aiTokens: number;
  storageMb: number;
  channels: string[];
}

export interface Subscription {
  id: string;
  planId: string;
  planName: string;
  status: string;
  provider?: string;
  trialEndsAt?: string;
  currentPeriodEnd?: string;
  limits: PlanLimits;
}

export interface Invoice {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  paidAt?: string;
  createdAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug?: string;
  status?: string;
  subscription?: {
    planId: string;
    status: string;
    trialEndsAt?: string;
  };
}

export interface TenantMember {
  id: string;
  role: string;
  user: {
    id: string;
    email: string;
    name?: string;
  };
}

export type BillablePlanId = "STARTER" | "PRO" | "BUSINESS";
