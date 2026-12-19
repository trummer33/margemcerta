import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

const globalPixEvents = globalThis as unknown as {
  __margemcertaProcessedPixEvents?: Set<string>;
};

const processedPixEvents: Set<string> =
  globalPixEvents.__margemcertaProcessedPixEvents ?? new Set<string>();
globalPixEvents.__margemcertaProcessedPixEvents = processedPixEvents;

export async function POST(request: Request) {
  let body: {
    eventId?: string;
    id?: string | number;
    provider?: 'mercadopago' | 'asaas' | 'pix_sandbox';
    event?: string;
    type?: string;
    paymentId?: string;
    organizationId?: string | null;
    planTier?: string;
    data?: { id?: string };
    payment?: { id?: string; externalReference?: string; status?: string };
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Payload de webhook Pix inválido.' },
      { status: 400 }
    );
  }

  // Optional shared-secret validation for Asaas / Mercado Pago webhooks
  const expectedToken = process.env.PIX_WEBHOOK_TOKEN;
  if (expectedToken) {
    const headerToken =
      request.headers.get('asaas-access-token') ||
      request.headers.get('x-webhook-token');
    if (headerToken !== expectedToken) {
      return NextResponse.json(
        { error: 'Token de webhook Pix inválido.' },
        { status: 401 }
      );
    }
  }

  const eventId = String(
    body.eventId ||
      body.id ||
      body.payment?.id ||
      body.data?.id ||
      body.paymentId ||
      ''
  ).trim();

  if (!eventId) {
    return NextResponse.json(
      { error: 'Identificador de evento Pix ausente.' },
      { status: 400 }
    );
  }

  const normalizedEventId = `pix:${eventId}`;

  // Idempotency guard (memory + Supabase billing_webhook_events)
  if (processedPixEvents.has(normalizedEventId)) {
    return NextResponse.json(
      { received: true, deduplicated: true, eventId: normalizedEventId },
      { status: 200 }
    );
  }

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const { data: existing } = await supabase
        .from('billing_webhook_events')
        .select('event_id')
        .eq('event_id', normalizedEventId)
        .maybeSingle();

      if (existing) {
        processedPixEvents.add(normalizedEventId);
        return NextResponse.json(
          { received: true, deduplicated: true, eventId: normalizedEventId },
          { status: 200 }
        );
      }
    } catch {
      // Continue with in-memory idempotency guard
    }
  }

  let organizationId = body.organizationId ?? null;
  let planTier = body.planTier || 'pro';

  if (body.payment?.externalReference?.includes(':')) {
    const [orgRef, planRef] = body.payment.externalReference.split(':');
    if (orgRef && orgRef !== 'demo') organizationId = orgRef;
    if (planRef) planTier = planRef;
  }

  const eventType =
    body.event || body.type || `${body.provider || 'pix'}.payment.approved`;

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
        event_id: normalizedEventId,
        event_type: eventType,
        organization_id: organizationId,
      });
    } catch {
      // Safe non-blocking sync
    }
  }

  processedPixEvents.add(normalizedEventId);

  return NextResponse.json(
    {
      received: true,
      deduplicated: false,
      eventId: normalizedEventId,
      planTier,
    },
    { status: 200 }
  );
}
