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

export interface ApiKeyListItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface ApiKeyCreated {
  id: string;
  name: string;
  keyPrefix: string;
  token: string;
  authorization: string;
  mcpUrl: string;
  expiresAt?: string | null;
  createdAt: string;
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
  dataEncerramento?: string;
  orgao?: { id?: string; nome?: string; cnpj?: string; poder?: string; esfera?: string };
  unidade?: { id?: string; nome?: string; municipio?: string; uf?: string };
  categoria?: { id: string; nome?: string };
  processo?: string;
  numeroCompra?: string;
  anoCompra?: number;
  modoDisputa?: string;
  srp?: boolean;
  amparoLegal?: string;
  informacaoComplementar?: string;
  linkSistemaOrigem?: string;
  linkProcessoEletronico?: string;
  linkPncp?: string;
  usuarioNome?: string;
  tipoInstrumento?: string;
  itens?: Array<{ id: string; descricao?: string; quantidade?: number }>;
  documentos?: Array<{
    id: string;
    nome?: string;
    status?: string;
    tipo?: string;
    url?: string;
    dataPublicacao?: string;
    fonte?: "pncp" | "upload";
    pncpDocId?: string;
    hasStoredFile?: boolean;
  }>;
}

export interface BuscarLicitacoesFilters {
  q?: string;
  uf?: string[];
  municipio?: string;
  modalidade?: string;
  situacao?: string;
  valorMin?: number;
  valorMax?: number;
  publicadaDe?: string;
  publicadaAte?: string;
  cursor?: string;
  limit?: number;
}

export interface TenantKeyword {
  id: string;
  tenantId: string;
  userId: string;
  keyword: string;
  uf?: string | null;
  active: boolean;
  createdAt: string;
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

export interface NotificationChannels {
  discordWebhookUrl: string | null;
  discordConfigured: boolean;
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

export const DOCUMENTO_STATUSES = ["PENDING", "PROCESSING", "INDEXED", "FAILED"] as const;
export type DocumentoStatusFilter = (typeof DOCUMENTO_STATUSES)[number];

export interface IndexedDocument {
  id: string;
  licitacaoId?: string;
  nome: string;
  mimeType?: string;
  sizeBytes?: number;
  pages?: number;
  status: string;
  pncpDocId?: string;
  fonte: "pncp" | "upload";
  hasStoredFile: boolean;
  createdAt: string;
}

export interface ListDocumentsFilters {
  status?: DocumentoStatusFilter;
  cursor?: string;
  limit?: number;
}

export interface AiUsageRecord {
  id: string;
  feature: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  createdAt: string;
}

export interface ListAiUsageFilters {
  feature?: string;
  cursor?: string;
  limit?: number;
}

export interface ResumoIaListItem {
  id: string;
  licitacaoId: string;
  excerpt?: string;
  risco?: string;
  model?: string;
  createdAt: string;
}

export interface ListResumosFilters {
  cursor?: string;
  limit?: number;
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
  notificationChannels?: NotificationChannels;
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
