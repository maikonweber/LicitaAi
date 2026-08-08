import { TenantOrmEntity } from './tenant.orm-entity';
import { UserOrmEntity } from './user.orm-entity';
import { MembershipOrmEntity } from './membership.orm-entity';
import { InviteOrmEntity } from './invite.orm-entity';
import { PlanOrmEntity } from './plan.orm-entity';
import { SubscriptionOrmEntity } from './subscription.orm-entity';
import { OrgaoOrmEntity } from './orgao.orm-entity';
import { UnidadeOrmEntity } from './unidade.orm-entity';
import { CategoriaOrmEntity } from './categoria.orm-entity';
import { LicitacaoOrmEntity } from './licitacao.orm-entity';
import { ItemOrmEntity } from './item.orm-entity';
import { DocumentoOrmEntity } from './documento.orm-entity';
import { ResumoIaOrmEntity } from './resumo-ia.orm-entity';
import { AlertRuleOrmEntity } from './alert-rule.orm-entity';
import { FavoriteOrmEntity } from './favorite.orm-entity';
import { FilterOrmEntity } from './filter.orm-entity';
import { TenantKeywordOrmEntity } from './tenant-keyword.orm-entity';
import { OutboxEventOrmEntity } from './outbox-event.orm-entity';
import { AuditLogOrmEntity } from './audit-log.orm-entity';
import { DocChunkOrmEntity } from './doc-chunk.orm-entity';
import { ChatSessionOrmEntity } from './chat-session.orm-entity';
import { ChatMessageOrmEntity } from './chat-message.orm-entity';
import { AiUsageOrmEntity } from './ai-usage.orm-entity';
import { InvoiceOrmEntity } from './invoice.orm-entity';
import { WebhookEventOrmEntity } from './webhook-event.orm-entity';
import { ApiKeyOrmEntity } from './api-key.orm-entity';

export const entities = [
  TenantOrmEntity,
  UserOrmEntity,
  MembershipOrmEntity,
  InviteOrmEntity,
  PlanOrmEntity,
  SubscriptionOrmEntity,
  OrgaoOrmEntity,
  UnidadeOrmEntity,
  CategoriaOrmEntity,
  LicitacaoOrmEntity,
  ItemOrmEntity,
  DocumentoOrmEntity,
  ResumoIaOrmEntity,
  AlertRuleOrmEntity,
  FavoriteOrmEntity,
  FilterOrmEntity,
  TenantKeywordOrmEntity,
  OutboxEventOrmEntity,
  AuditLogOrmEntity,
  DocChunkOrmEntity,
  ChatSessionOrmEntity,
  ChatMessageOrmEntity,
  AiUsageOrmEntity,
  InvoiceOrmEntity,
  WebhookEventOrmEntity,
  ApiKeyOrmEntity,
];

export * from './tenant.orm-entity';
export * from './user.orm-entity';
export * from './membership.orm-entity';
export * from './invite.orm-entity';
export * from './plan.orm-entity';
export * from './subscription.orm-entity';
export * from './orgao.orm-entity';
export * from './unidade.orm-entity';
export * from './categoria.orm-entity';
export * from './licitacao.orm-entity';
export * from './item.orm-entity';
export * from './documento.orm-entity';
export * from './resumo-ia.orm-entity';
export * from './alert-rule.orm-entity';
export * from './favorite.orm-entity';
export * from './filter.orm-entity';
export * from './tenant-keyword.orm-entity';
export * from './outbox-event.orm-entity';
export * from './audit-log.orm-entity';
export * from './doc-chunk.orm-entity';
export * from './chat-session.orm-entity';
export * from './chat-message.orm-entity';
export * from './ai-usage.orm-entity';
export * from './invoice.orm-entity';
export * from './webhook-event.orm-entity';
export * from './api-key.orm-entity';
