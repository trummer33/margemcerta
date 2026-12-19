import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { isBillingSandboxEnabled } from '@/lib/server/billing-mode';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

function safeTokenEquals(a: string | null, b: string): boolean {
  if (!a) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const globalPixEvents = globalThis as unknown as {
  __margemcertaProcessedPixEvents?: Set<string>;
};

const processedPixEvents: Set<string> =
  globalPixEvents.__margemcertaProcessedPixEvents ?? new Set<string>();
globalPixEvents.__margemcertaProcessedPixEvents = processedPixEvents;

const PAID_TIERS = new Set(['essencial', 'pro', 'multi_loja']);

type PixWebhookBody = {
  eventId?: string;
  id?: string | number;
  provider?: 'mercadopago' | 'asaas' | 'pix_sandbox';
  action?: string;
  event?: string;
  type?: string;
  paymentId?: string;
  organizationId?: string | null;
  planTier?: string;
  data?: { id?: string | number };
  payment?: { id?: string; externalReference?: string; status?: string };
};

type VerifiedPayment = {
  eventId: string;
  eventType: string;
  organizationId: string | null;
  planTier: string;
};

function ignored(reason: string) {
  return NextResponse.json({ received: true, ignored: reason }, { status: 200 });
}

/**
 * Recebe a confirmação de pagamento Pix e ativa o plano.
 *
 * O plano só é ativado quando o pagamento é comprovado:
 *  - Mercado Pago: consultamos a API do Mercado Pago com o id recebido e só
 *    seguimos se o status for "approved". Empresa e plano vêm do
 *    external_reference que NÓS gravamos ao criar a cobrança.
 *  - Asaas: exige o token secreto PIX_WEBHOOK_TOKEN no cabeçalho.
 *  - Simulação: somente em desenvolvimento (ver billing-mode.ts).
 * Qualquer outro pedido é recusado.
 */
export async function POST(request: Request) {
  let body: PixWebhookBody;
  try {
    body = (await request.json()) as PixWebhookBody;
  } catch {
    body = {};
  }

  const url = new URL(request.url);
  let verified: VerifiedPayment | null = null;

  // 1. Mercado Pago (notificação: { type: "payment", data: { id } } ou ?data.id=)
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const mpPaymentId =
    body.data?.id ??
    url.searchParams.get('data.id') ??
    (url.searchParams.get('topic') === 'payment'
      ? url.searchParams.get('id')
      : null);

  if (mpToken && mpPaymentId && body.provider !== 'pix_sandbox') {
    const res = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(mpPaymentId))}`,
      { headers: { Authorization: `Bearer ${mpToken}` }, cache: 'no-store' }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: 'Pagamento não encontrado no Mercado Pago.' },
        { status: 400 }
      );
    }
    const payment = (await res.json()) as {
      id?: number | string;
      status?: string;
      external_reference?: string | null;
    };
    if (payment.status !== 'approved') {
      return ignored(`status ${payment.status ?? 'desconhecido'}`);
    }
    let ref: { organization_id?: string | null; plan_tier?: string } = {};
    try {
      ref = JSON.parse(payment.external_reference || '{}');
    } catch {
      ref = {};
    }
    verified = {
      eventId: `mercadopago:${payment.id}`,
      eventType: 'mercadopago.payment.approved',
      organizationId: ref.organization_id ?? null,
      planTier: ref.plan_tier ?? '',
    };
  }

  // 2. Asaas (token secreto configurado no painel do Asaas)
  const asaasToken = process.env.PIX_WEBHOOK_TOKEN;
  if (!verified && asaasToken) {
    const headerToken =
      request.headers.get('asaas-access-token') ||
      request.headers.get('x-webhook-token');
    if (safeTokenEquals(headerToken, asaasToken)) {
      if (!['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED'].includes(body.event ?? '')) {
        return ignored(`evento ${body.event ?? 'desconhecido'}`);
      }
      const [orgRef, planRef] = (body.payment?.externalReference ?? '').split(':');
      verified = {
        eventId: `asaas:${body.payment?.id ?? body.id ?? ''}`,
        eventType: `asaas.${body.event}`,
        organizationId: orgRef && orgRef !== 'demo' ? orgRef : null,
        planTier: planRef ?? '',
      };
    }
  }

  // 3. Simulação (somente desenvolvimento)
  if (!verified && body.provider === 'pix_sandbox' && isBillingSandboxEnabled()) {
    verified = {
      eventId: `sandbox:${body.paymentId ?? body.eventId ?? ''}`,
      eventType: 'pix_sandbox.payment.approved',
      organizationId: body.organizationId ?? null,
      planTier: body.planTier || 'pro',
    };
  }

  if (!verified) {
    return NextResponse.json(
      { error: 'Notificação de pagamento não verificada.' },
      { status: 401 }
    );
  }

  if (!PAID_TIERS.has(verified.planTier) || verified.eventId.endsWith(':')) {
    return NextResponse.json(
      { error: 'Notificação de pagamento incompleta.' },
      { status: 400 }
    );
  }

  const { eventId, eventType, organizationId, planTier } = verified;

  // Idempotência (memória + tabela billing_webhook_events)
  if (processedPixEvents.has(eventId)) {
    return NextResponse.json(
      { received: true, deduplicated: true, eventId },
      { status: 200 }
    );
  }

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const { data: existing } = await supabase
        .from('billing_webhook_events')
        .select('event_id')
        .eq('event_id', eventId)
        .maybeSingle();

      if (existing) {
        processedPixEvents.add(eventId);
        return NextResponse.json(
          { received: true, deduplicated: true, eventId },
          { status: 200 }
        );
      }
    } catch {
      // Segue com a proteção em memória
    }
  }

  if (supabase && organizationId) {
    try {
      await supabase
        .from('organizations')
        .update({
          plan_tier: planTier,
          subscription_status: 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('id', organizationId);

      await supabase.from('billing_webhook_events').insert({
        event_id: eventId,
        event_type: eventType,
        organization_id: organizationId,
      });
    } catch {
      // Falha não bloqueante; o provedor reenvia a notificação
    }
  }

  processedPixEvents.add(eventId);

  return NextResponse.json(
    { received: true, deduplicated: false, eventId, planTier },
    { status: 200 }
  );
}
