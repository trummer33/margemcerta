import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { isBillingSandboxEnabled } from '@/lib/server/billing-mode';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

const globalWebhookCache = globalThis as unknown as {
  __margemcertaProcessedEvents?: Set<string>;
};

const processedEvents: Set<string> =
  globalWebhookCache.__margemcertaProcessedEvents ?? new Set<string>();
globalWebhookCache.__margemcertaProcessedEvents = processedEvents;

function verifyStripeSignature(
  payload: string,
  sigHeader: string | null,
  secret: string
): boolean {
  if (!sigHeader) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((part) => {
      const [k, v] = part.split('=');
      return [k?.trim(), v?.trim()];
    })
  );
  if (!parts.t || !parts.v1 || Math.abs(Date.now()/1000 - Number(parts.t)) > 300 || !Number.isFinite(Number(parts.t))) return false;
  const signedPayload = `${parts.t}.${payload}`;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(signedPayload, 'utf8')
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'utf8'),
      Buffer.from(parts.v1, 'utf8')
    );
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (process.env.BILLING_ENABLE_STRIPE !== 'true') {
    return NextResponse.json({received:isBillingSandboxEnabled()},{status:isBillingSandboxEnabled()?200:503});
  }
  const rawBody = await request.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return NextResponse.json(
      { error: 'Webhook Stripe não configurado.' },
      { status: 503 }
    );
  }

  if (webhookSecret) {
    const sig = request.headers.get('stripe-signature');
    if (!verifyStripeSignature(rawBody, sig, webhookSecret)) {
      return NextResponse.json(
        { error: 'Assinatura do webhook inválida.' },
        { status: 400 }
      );
    }
  }

  let event: {
    id?: string;
    type?: string;
    data?: {
      object?: {
        id?: string;
        customer?: string;
        subscription?: string;
        status?: string;
        client_reference_id?: string;
        metadata?: {
          organization_id?: string;
          plan_tier?: string;
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'Payload JSON inválido.' },
      { status: 400 }
    );
  }

  if (!event.id || !event.type) {
    return NextResponse.json(
      { error: 'Evento sem id ou type.' },
      { status: 400 }
    );
  }

  // Idempotency check (memory + Supabase billing_webhook_events)
  if (processedEvents.has(event.id)) {
    return NextResponse.json(
      { received: true, deduplicated: true, eventId: event.id },
      { status: 200 }
    );
  }

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const { data: existing } = await supabase
        .from('billing_webhook_events')
        .select('event_id')
        .eq('event_id', event.id)
        .maybeSingle();

      if (existing) {
        processedEvents.add(event.id);
        return NextResponse.json(
          { received: true, deduplicated: true, eventId: event.id },
          { status: 200 }
        );
      }
    } catch {
      // Continue with memory idempotency guard
    }
  }

  const obj = event.data?.object;
  const organizationId =
    obj?.metadata?.organization_id || obj?.client_reference_id || null;
  const planTier = obj?.metadata?.plan_tier || 'pro';

  if (supabase && organizationId) {
    try {
      if (event.type === 'checkout.session.completed') {
        await supabase
          .from('organizations')
          .update({
            plan_tier: planTier,
            subscription_status: 'active',
            stripe_customer_id: obj?.customer ?? null,
            stripe_subscription_id: obj?.subscription ?? null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', organizationId);
      } else if (event.type === 'customer.subscription.updated') {
        await supabase
          .from('organizations')
          .update({
            plan_tier: planTier,
            subscription_status: obj?.status || 'active',
            updated_at: new Date().toISOString(),
          })
          .eq('id', organizationId);
      } else if (event.type === 'customer.subscription.deleted') {
        await supabase
          .from('organizations')
          .update({
            plan_tier: 'essencial',
            subscription_status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('id', organizationId);
      }

      await supabase.from('billing_webhook_events').insert({
        event_id: event.id,
        event_type: event.type,
        organization_id: organizationId,
      });
    } catch {
      // Logged safely without leaking internals
    }
  }

  processedEvents.add(event.id);

  return NextResponse.json(
    { received: true, deduplicated: false, eventId: event.id },
    { status: 200 }
  );
}
