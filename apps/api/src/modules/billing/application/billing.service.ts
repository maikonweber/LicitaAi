import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Stripe from 'stripe';
import {
  InvoiceOrmEntity,
  MembershipOrmEntity,
  OutboxEventOrmEntity,
  PlanOrmEntity,
  SubscriptionOrmEntity,
  TenantOrmEntity,
  UserOrmEntity,
  WebhookEventOrmEntity,
} from '@licitamais/database';
import {
  BillablePlanId,
  PAYMENT_GATEWAY,
  PaymentGateway,
  parsePlanLimits,
} from '../domain/payment-gateway';
import { StripeGateway } from '../infrastructure/stripe.gateway';
import {
  getInvoiceSubscriptionId,
  getSubscriptionPeriodEnd,
} from '../infrastructure/stripe.helpers';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly stripeGateway: StripeGateway,
    private readonly config: ConfigService,
    @InjectRepository(SubscriptionOrmEntity) private readonly subscriptions: Repository<SubscriptionOrmEntity>,
    @InjectRepository(PlanOrmEntity) private readonly plans: Repository<PlanOrmEntity>,
    @InjectRepository(TenantOrmEntity) private readonly tenants: Repository<TenantOrmEntity>,
    @InjectRepository(UserOrmEntity) private readonly users: Repository<UserOrmEntity>,
    @InjectRepository(MembershipOrmEntity) private readonly memberships: Repository<MembershipOrmEntity>,
    @InjectRepository(InvoiceOrmEntity) private readonly invoices: Repository<InvoiceOrmEntity>,
    @InjectRepository(OutboxEventOrmEntity) private readonly outbox: Repository<OutboxEventOrmEntity>,
    @InjectRepository(WebhookEventOrmEntity) private readonly webhookEvents: Repository<WebhookEventOrmEntity>,
  ) {}

  async getSubscription(tenantId: string) {
    const subscription = await this.subscriptions.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
      relations: ['plan'],
    });
    if (!subscription) throw new NotFoundException('Assinatura não encontrada');

    const limits = parsePlanLimits(subscription.plan.limits as Record<string, unknown>);
    return {
      id: subscription.id,
      planId: subscription.planId,
      planName: subscription.plan.name,
      status: subscription.status,
      provider: subscription.provider,
      trialEndsAt: subscription.trialEndsAt,
      currentPeriodEnd: subscription.currentPeriodEnd,
      limits,
    };
  }

  async listPlans() {
    const plans = await this.plans.find({ order: { priceCents: 'ASC' } });
    return plans.map((p) => ({
      id: p.id,
      name: p.name,
      priceCents: p.priceCents,
      limits: parsePlanLimits(p.limits as Record<string, unknown>),
      billable: ['STARTER', 'PRO', 'BUSINESS'].includes(p.id),
    }));
  }

  async subscribe(tenantId: string, userId: string, planId: BillablePlanId) {
    if (!this.stripeGateway.isEnabled()) {
      throw new BadRequestException('Stripe não configurado');
    }

    const priceId = this.resolvePriceId(planId);
    if (!priceId) {
      throw new BadRequestException(`Price ID Stripe não configurado para plano ${planId}`);
    }

    const plan = await this.plans.findOne({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Plano não encontrado');

    const tenant = await this.tenants.findOne({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant não encontrado');

    const membership = await this.memberships.findOne({ where: { tenantId, userId } });
    if (!membership) throw new ForbiddenException('Sem permissão');

    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;
    let stripeCustomerId = settings.stripeCustomerId as string | undefined;

    if (!stripeCustomerId) {
      stripeCustomerId = await this.gateway.createCustomer(
        user.email,
        user.name ?? tenant.name,
        tenantId,
      );
      tenant.settings = { ...settings, stripeCustomerId };
      await this.tenants.save(tenant);
    }

    const subscription = await this.subscriptions.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
    const trialDays =
      subscription?.status === 'TRIALING' && subscription.trialEndsAt
        ? Math.max(
            0,
            Math.ceil((subscription.trialEndsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000)),
          )
        : undefined;

    return this.gateway.createCheckoutSession({
      customerId: stripeCustomerId,
      priceId,
      tenantId,
      planId,
      successUrl: this.config.get<string>('STRIPE_SUCCESS_URL')!,
      cancelUrl: this.config.get<string>('STRIPE_CANCEL_URL')!,
      trialDays: trialDays && trialDays > 0 ? trialDays : undefined,
    });
  }

  async cancel(tenantId: string) {
    const subscription = await this.subscriptions.findOne({
      where: { tenantId, provider: 'STRIPE' },
      order: { createdAt: 'DESC' },
    });
    if (!subscription?.providerRef) {
      throw new BadRequestException('Nenhuma assinatura Stripe ativa');
    }

    await this.gateway.cancelSubscription(subscription.providerRef);
    return { status: 'CANCELING', cancelAtPeriodEnd: true };
  }

  async listInvoices(tenantId: string) {
    return this.invoices.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
      take: 24,
    });
  }

  async handleStripeWebhook(payload: Buffer, signature: string) {
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!secret) throw new BadRequestException('Webhook secret não configurado');

    const event = this.stripeGateway.constructWebhookEvent(
      payload,
      signature,
      secret,
    ) as Stripe.Event;

    const existing = await this.webhookEvents.findOne({ where: { id: event.id } });
    if (existing) {
      this.logger.log(`Webhook ${event.id} já processado — ignorando`);
      return { received: true, duplicate: true };
    }

    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await this.onCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
          break;
        case 'customer.subscription.updated':
          await this.onSubscriptionUpdated(event.data.object as Stripe.Subscription);
          break;
        case 'customer.subscription.deleted':
          await this.onSubscriptionDeleted(event.data.object as Stripe.Subscription);
          break;
        case 'invoice.paid':
          await this.onInvoicePaid(event.data.object as Stripe.Invoice);
          break;
        case 'invoice.payment_failed':
          await this.onPaymentFailed(event.data.object as Stripe.Invoice);
          break;
        default:
          this.logger.debug(`Webhook ignorado: ${event.type}`);
      }

      await this.webhookEvents.save(
        this.webhookEvents.create({
          id: event.id,
          provider: 'STRIPE',
          eventType: event.type,
        }),
      );
    } catch (err) {
      this.logger.error(`Erro webhook ${event.type}: ${(err as Error).message}`);
      throw err;
    }

    return { received: true };
  }

  private async onCheckoutCompleted(session: Stripe.Checkout.Session) {
    const tenantId = session.metadata?.tenantId;
    const planId = session.metadata?.planId;
    if (!tenantId || !planId) return;

    const stripeSubId =
      typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
    if (!stripeSubId) return;

    const stripeSub = await this.stripeGateway.retrieveSubscription(stripeSubId);
    await this.activateSubscription(tenantId, planId, stripeSub);
  }

  private async onSubscriptionUpdated(sub: Stripe.Subscription) {
    const tenantId = sub.metadata?.tenantId;
    const planId = sub.metadata?.planId;
    if (!tenantId) return;

    const local = await this.subscriptions.findOne({
      where: { tenantId, provider: 'STRIPE' },
      order: { createdAt: 'DESC' },
    });
    if (!local) return;

    local.status = this.mapStripeStatus(sub.status);
    const periodEnd = getSubscriptionPeriodEnd(sub);
    if (periodEnd) local.currentPeriodEnd = periodEnd;
    if (planId) local.planId = planId;
    await this.subscriptions.save(local);

    await this.syncTenantStatus(tenantId, local.status);
  }

  private async onSubscriptionDeleted(sub: Stripe.Subscription) {
    const tenantId = sub.metadata?.tenantId;
    if (!tenantId) return;

    await this.subscriptions.update(
      { tenantId, provider: 'STRIPE', providerRef: sub.id },
      { status: 'CANCELED' },
    );
    await this.tenants.update(tenantId, { status: 'CANCELLED' });
  }

  private async onInvoicePaid(invoice: Stripe.Invoice) {
    const subId = getInvoiceSubscriptionId(invoice);

    let subscription: SubscriptionOrmEntity | null = null;
    if (subId) {
      subscription = await this.subscriptions.findOne({ where: { providerRef: subId } });
    }
    const tenantId = subscription?.tenantId;
    if (!tenantId) return;

    const providerRef = invoice.id;
    const exists = await this.invoices.findOne({ where: { providerRef } });
    if (exists) return;

    await this.invoices.save(
      this.invoices.create({
        tenantId,
        subscriptionId: subscription?.id,
        amount: String((invoice.amount_paid ?? 0) / 100),
        currency: (invoice.currency ?? 'brl').toUpperCase(),
        status: 'PAID',
        providerRef,
        invoiceUrl: invoice.hosted_invoice_url ?? undefined,
      }),
    );

    await this.outbox.save(
      this.outbox.create({
        tenantId,
        aggregate: 'subscription',
        eventType: 'pagamento.aprovado',
        payload: {
          tenantId,
          subscriptionId: subscription?.id,
          planId: subscription?.planId,
          invoiceId: providerRef,
        },
      }),
    );
  }

  private async onPaymentFailed(invoice: Stripe.Invoice) {
    const subId = getInvoiceSubscriptionId(invoice);
    if (!subId) return;

    const local = await this.subscriptions.findOne({
      where: { providerRef: subId },
    });
    if (!local) return;

    local.status = 'PAST_DUE';
    await this.subscriptions.save(local);
    await this.tenants.update(local.tenantId, { status: 'PAST_DUE' });
  }

  private async activateSubscription(
    tenantId: string,
    planId: string,
    stripeSub: Stripe.Subscription,
  ) {
    let subscription = await this.subscriptions.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });

    if (!subscription) {
      subscription = this.subscriptions.create({ tenantId });
    }

    subscription.planId = planId;
    subscription.provider = 'STRIPE';
    subscription.providerRef = stripeSub.id;
    subscription.status = this.mapStripeStatus(stripeSub.status);
    const periodEnd = getSubscriptionPeriodEnd(stripeSub);
    if (periodEnd) subscription.currentPeriodEnd = periodEnd;
    subscription.trialEndsAt = stripeSub.trial_end
      ? new Date(stripeSub.trial_end * 1000)
      : undefined;

    await this.subscriptions.save(subscription);
    await this.syncTenantStatus(tenantId, subscription.status);

    await this.outbox.save(
      this.outbox.create({
        tenantId,
        aggregate: 'subscription',
        eventType: 'pagamento.aprovado',
        payload: {
          tenantId,
          subscriptionId: subscription.id,
          planId,
        },
      }),
    );
  }

  private mapStripeStatus(status: Stripe.Subscription.Status): string {
    const map: Record<string, string> = {
      active: 'ACTIVE',
      trialing: 'TRIALING',
      past_due: 'PAST_DUE',
      canceled: 'CANCELED',
      unpaid: 'PAST_DUE',
      incomplete: 'PAST_DUE',
      incomplete_expired: 'CANCELED',
      paused: 'SUSPENDED',
    };
    return map[status] ?? 'ACTIVE';
  }

  private async syncTenantStatus(tenantId: string, subStatus: string) {
    const tenantStatus =
      subStatus === 'ACTIVE' || subStatus === 'TRIALING'
        ? 'ACTIVE'
        : subStatus === 'PAST_DUE'
          ? 'PAST_DUE'
          : subStatus === 'CANCELED'
            ? 'CANCELLED'
            : 'ACTIVE';
    await this.tenants.update(tenantId, { status: tenantStatus });
  }

  private resolvePriceId(planId: BillablePlanId): string | undefined {
    const map: Record<BillablePlanId, string | undefined> = {
      STARTER: this.config.get<string>('STRIPE_PRICE_STARTER'),
      PRO: this.config.get<string>('STRIPE_PRICE_PRO'),
      BUSINESS: this.config.get<string>('STRIPE_PRICE_BUSINESS'),
    };
    return map[planId];
  }
}
