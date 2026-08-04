import { Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { CqrsModule } from '@nestjs/cqrs';
import { AppConfigModule } from '@licitamais/config';
import { DatabaseModule } from '@licitamais/database';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { LicitacoesModule } from './modules/licitacoes/licitacoes.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { EventsModule } from './modules/events/events.module';
import { QueueModule } from './modules/queue/queue.module';
import { LlmModule } from '@licitamais/llm';
import { StorageModule } from '@licitamais/storage';
import { RagCoreModule } from '@licitamais/rag-core';
import { IaModule } from './modules/ia/ia.module';
import { RagModule } from './modules/rag/rag.module';
import { ChatModule } from './modules/chat/chat.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { BillingModule } from './modules/billing/billing.module';
import { FiltersModule } from './modules/filters/filters.module';
import { KeywordsModule } from './modules/keywords/keywords.module';
import { SyncModule } from './modules/sync/sync.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    CqrsModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    QueueModule,
    LlmModule,
    StorageModule,
    RagCoreModule,
    HealthModule,
    AuthModule,
    TenantModule,
    LicitacoesModule,
    AlertsModule,
    EventsModule,
    IaModule,
    RagModule,
    ChatModule,
    DashboardModule,
    BillingModule,
    FiltersModule,
    KeywordsModule,
    SyncModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
