import Stripe from 'stripe';

export function getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | undefined {
  const legacy = invoice as Stripe.Invoice & {
    subscription?: string | Stripe.Subscription | null;
  };
  if (typeof legacy.subscription === 'string') return legacy.subscription;
  if (legacy.subscription && typeof legacy.subscription === 'object') {
    return legacy.subscription.id;
  }

  const parent = (invoice as Stripe.Invoice & {
    parent?: { subscription_details?: { subscription?: string } };
  }).parent;
  return parent?.subscription_details?.subscription;
}

export function getSubscriptionPeriodEnd(sub: Stripe.Subscription): Date | undefined {
  const legacy = sub as Stripe.Subscription & { current_period_end?: number };
  if (legacy.current_period_end) {
    return new Date(legacy.current_period_end * 1000);
  }
  const item = sub.items?.data?.[0] as { current_period_end?: number } | undefined;
  if (item?.current_period_end) {
    return new Date(item.current_period_end * 1000);
  }
  return undefined;
}
