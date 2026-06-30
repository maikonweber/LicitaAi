export interface PlanLimits {
  seats: number;
  alerts: number;
  aiTokens: number;
  storageMb: number;
  channels: string[];
}

export type BillablePlanId = 'STARTER' | 'PRO' | 'BUSINESS';

export interface CheckoutSessionResult {
  checkoutUrl: string;
  sessionId: string;
}

export interface PaymentGateway {
  createCustomer(email: string, name: string, tenantId: string): Promise<string>;
  createCheckoutSession(input: {
    customerId: string;
    priceId: string;
    tenantId: string;
    planId: string;
    successUrl: string;
    cancelUrl: string;
    trialDays?: number;
  }): Promise<CheckoutSessionResult>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  constructWebhookEvent(payload: Buffer, signature: string, secret: string): unknown;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export function parsePlanLimits(raw: Record<string, unknown>): PlanLimits {
  return {
    seats: Number(raw.seats ?? 1),
    alerts: Number(raw.alerts ?? 1),
    aiTokens: Number(raw.aiTokens ?? 10000),
    storageMb: Number(raw.storageMb ?? 50),
    channels: Array.isArray(raw.channels) ? (raw.channels as string[]) : ['EMAIL'],
  };
}

export function isUnlimited(value: number): boolean {
  return value < 0;
}
