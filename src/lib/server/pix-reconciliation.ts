import type { SupabaseClient } from '@supabase/supabase-js';

export interface PixOrder {
  id: string;
  provider_payment_id: string;
  amount_cents: number;
  test_mode: boolean;
}

export function matchesApprovedPix(payment: Record<string, unknown>, order: PixOrder): boolean {
  return payment.status === 'approved' &&
    String(payment.id) === order.provider_payment_id &&
    payment.external_reference === order.id &&
    payment.currency_id === 'BRL' &&
    payment.payment_method_id === 'pix' &&
    typeof payment.live_mode === 'boolean' &&
    (!payment.live_mode) === order.test_mode &&
    typeof payment.transaction_amount === 'number' &&
    Number.isFinite(payment.transaction_amount) &&
    Math.round(payment.transaction_amount * 100) === order.amount_cents;
}

export async function fetchApprovedPix(token: string, order: PixOrder): Promise<boolean> {
  if (!/^\d+$/.test(order.provider_payment_id)) return false;
  try {
    const response = await fetch('https://api.mercadopago.com/v1/payments/' + encodeURIComponent(order.provider_payment_id), {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const payment = await response.json();
    return matchesApprovedPix(payment, order);
  } catch {
    console.warn('mp_pix_reconcile_provider_unavailable');
    return false;
  }
}

export async function activateRecoveredPix(admin: SupabaseClient, order: PixOrder): Promise<boolean> {
  try {
    const { error } = await admin.rpc('activate_verified_pix', {
      p_order: order.id,
      p_payment: order.provider_payment_id,
      p_amount_cents: order.amount_cents,
      p_test: order.test_mode,
    });
    if (error) console.warn('mp_pix_reconcile_activation_failed');
    return !error;
  } catch {
    console.warn('mp_pix_reconcile_provider_unavailable');
    return false;
  }
}

export async function reconcilePixOrder(admin: SupabaseClient, token: string, order: PixOrder): Promise<boolean> {
  return await fetchApprovedPix(token, order) && await activateRecoveredPix(admin, order);
}
