import type { PlanTier } from '../plans';
import { getPlanEntitlements } from '../plans';

export type ReservedPixOrder = { id: string; provider_payment_id: string | null; expires_at: string };

export function pixProviderRequest(order: ReservedPixOrder, token: string, appUrl: string, email: string, plan: PlanTier, cycle: string, amountBRL: number): [string, RequestInit] {
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'X-Idempotency-Key': order.id };
  if (order.provider_payment_id) return [
    'https://api.mercadopago.com/v1/payments/' + encodeURIComponent(order.provider_payment_id),
    { headers, cache: 'no-store', signal: AbortSignal.timeout(10000) },
  ];
  return ['https://api.mercadopago.com/v1/payments', {
    method: 'POST', headers, signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      transaction_amount: amountBRL, description: 'MargemCerta - ' + getPlanEntitlements(plan).label + ' (' + cycle + ')',
      payment_method_id: 'pix', payer: {email},
      notification_url: new URL('/api/billing/pix/webhook', appUrl).toString(),
      external_reference: order.id, date_of_expiration: new Date(order.expires_at).toISOString(),
    }),
  }];
}
