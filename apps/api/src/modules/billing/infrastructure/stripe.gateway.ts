import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import {
  CheckoutSessionResult,
  PaymentGateway,
} from '../domain/payment-gateway';

@Injectable()
export class StripeGateway implements PaymentGateway {
  private readonly logger = new Logger(StripeGateway.name);
  private readonly stripe: Stripe | null;
  private readonly enabled: boolean;

  constructor(private readonly config: ConfigService) {
    const key = config.get<string>('STRIPE_SECRET_KEY');
    this.enabled = Boolean(key);
    // stripe@v22 CJS: module.exports = Stripe (Nest/tsc may wrap import as .default)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const StripeCtor = require('stripe') as typeof Stripe;
    this.stripe = key ? new StripeCtor(key) : null;
  }

  private client(): Stripe {
    if (!this.stripe) {
      throw new Error('Stripe não configurado — defina STRIPE_SECRET_KEY');
    }
    return this.stripe;
  }

  async createCustomer(email: string, name: string, tenantId: string): Promise<string> {
    const customer = await this.client().customers.create({
      email,
      name,
      metadata: { tenantId },
    });
    return customer.id;
  }

  async createCheckoutSession(input: {
    customerId: string;
    priceId: string;
    tenantId: string;
    planId: string;
    successUrl: string;
    cancelUrl: string;
    trialDays?: number;
  }): Promise<CheckoutSessionResult> {
    const session = await this.client().checkout.sessions.create({
      mode: 'subscription',
      customer: input.customerId,
      line_items: [{ price: input.priceId, quantity: 1 }],
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      metadata: { tenantId: input.tenantId, planId: input.planId },
      subscription_data: {
        metadata: { tenantId: input.tenantId, planId: input.planId },
        ...(input.trialDays ? { trial_period_days: input.trialDays } : {}),
      },
    });

    if (!session.url) throw new Error('Stripe não retornou URL de checkout');
    return { checkoutUrl: session.url, sessionId: session.id };
  }

  async cancelSubscription(subscriptionId: string): Promise<void> {
    await this.client().subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });
  }

  constructWebhookEvent(payload: Buffer, signature: string, secret: string): Stripe.Event {
    return this.client().webhooks.constructEvent(payload, signature, secret);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  retrieveSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    return this.client().subscriptions.retrieve(subscriptionId);
  }
}
