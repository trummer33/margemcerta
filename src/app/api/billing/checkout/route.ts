import { resolveTenant } from '@/lib/server/tenant-auth';
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  BILLING_UNAVAILABLE_MESSAGE,
  isBillingSandboxEnabled,
} from '@/lib/server/billing-mode';
import { getPlanEntitlements, type PlanTier } from '@/lib/plans';

const BILLABLE_PLANS = new Set<PlanTier>(['essencial', 'pro', 'multi_loja']);

export async function POST(request: Request) {
  let body: {
    plan?: string;
    cycle?: 'monthly' | 'annual';
    organizationId?: string | null;
    email?: string | null;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Dados de checkout inválidos.' },
      { status: 400 }
    );
  }

  const plan = body.plan as PlanTier;
  const cycle = body.cycle === 'monthly' ? 'monthly' : 'annual';

  if (!BILLABLE_PLANS.has(plan)) {
    return NextResponse.json(
      { error: 'Plano selecionado inválido.' },
      { status: 400 }
    );
  }

  const entitlement = getPlanEntitlements(plan);
  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    'https://margemcerta-657518661246.us-east1.run.app';

  const unitAmountCents = Math.round(
    (cycle === 'annual'
      ? Math.round(entitlement.monthlyPriceBRL * 0.8) * 12
      : entitlement.monthlyPriceBRL) * 100
  );

  // Stripe stays unavailable until its subscription reconciliation is separately validated.
  const stripeSecretKey = process.env.BILLING_ENABLE_STRIPE === 'true' ? process.env.STRIPE_SECRET_KEY : undefined;

  if (stripeSecretKey) {
    const tenant = await resolveTenant(request, body.organizationId, true);
    if (!tenant) return NextResponse.json({error:'Entre como proprietário da empresa.'},{status:401});
    try {
      const form = new URLSearchParams();
      form.set('mode', 'subscription');
      form.set(
        'success_url',
        `${origin}/precos?checkout=success&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`
      );
      form.set('cancel_url', `${origin}/precos?checkout=canceled`);
      form.set('line_items[0][quantity]', '1');
      form.set('line_items[0][price_data][currency]', 'brl');
      form.set(
        'line_items[0][price_data][unit_amount]',
        String(unitAmountCents)
      );
      form.set(
        'line_items[0][price_data][recurring][interval]',
        cycle === 'annual' ? 'year' : 'month'
      );
      form.set(
        'line_items[0][price_data][product_data][name]',
        `MargemCerta — Plano ${entitlement.label}`
      );
      if (body.organizationId) {
        form.set('client_reference_id', body.organizationId);
        form.set('metadata[organization_id]', body.organizationId);
      }
      form.set('metadata[plan_tier]', plan);
      if (tenant.user.email) {
        form.set('customer_email', tenant.user.email);
      }

      const stripeRes = await fetch(
        'https://api.stripe.com/v1/checkout/sessions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeSecretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );

      const session = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !session.url) {
        return NextResponse.json(
          {
            error:
              session.error?.message ||
              'Não foi possível iniciar o checkout no provedor de pagamentos.',
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        mode: 'stripe',
        sessionId: session.id,
        url: session.url,
      });
    } catch {
      return NextResponse.json(
        { error: 'Falha de comunicação com o gateway de pagamentos.' },
        { status: 502 }
      );
    }
  }

  // Checkout simulado (somente desenvolvimento / BILLING_SANDBOX=true)
  if (!isBillingSandboxEnabled()) {
    return NextResponse.json(
      { error: BILLING_UNAVAILABLE_MESSAGE },
      { status: 503 }
    );
  }
  const sessionId = `cs_sim_${crypto.randomBytes(8).toString('hex')}`;
  return NextResponse.json({
    mode: 'sandbox',
    sessionId,
    url: `/precos?checkout=success&plan=${plan}&cycle=${cycle}&session_id=${sessionId}`,
  });
}
