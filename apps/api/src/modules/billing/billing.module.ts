import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AiUsageOrmEntity,
  AlertRuleOrmEntity,
  InvoiceOrmEntity,
  MembershipOrmEntity,
  OutboxEventOrmEntity,
  PlanOrmEntity,
  SubscriptionOrmEntity,
  TenantOrmEntity,
  UserOrmEntity,
  WebhookEventOrmEntity,
} from '@licitamais/database';
import { PAYMENT_GATEWAY } from './domain/payment-gateway';
import { StripeGateway } from './infrastructure/stripe.gateway';
import { BillingService } from './application/billing.service';
import { QuotaService } from './application/quota.service';
import { BillingController } from './interface/billing.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SubscriptionOrmEntity,
      PlanOrmEntity,
      TenantOrmEntity,
      UserOrmEntity,
      MembershipOrmEntity,
      InvoiceOrmEntity,
      OutboxEventOrmEntity,
      WebhookEventOrmEntity,
      AiUsageOrmEntity,
      AlertRuleOrmEntity,
    ]),
  ],
  controllers: [BillingController],
  providers: [
    StripeGateway,
    { provide: PAYMENT_GATEWAY, useExisting: StripeGateway },
    BillingService,
    QuotaService,
  ],
  exports: [BillingService, QuotaService],
})
export class BillingModule {}
