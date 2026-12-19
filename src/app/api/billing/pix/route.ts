import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getPlanEntitlements, type PlanTier } from '@/lib/plans';
import {
  BILLING_UNAVAILABLE_MESSAGE,
  isBillingSandboxEnabled,
} from '@/lib/server/billing-mode';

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
      { error: 'Dados de pagamento Pix inválidos.' },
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
  const amountBRL =
    cycle === 'annual'
      ? Math.round(entitlement.monthlyPriceBRL * 0.8) * 12
      : entitlement.monthlyPriceBRL;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const payerEmail =
    body.email && !body.email.startsWith('demo@')
      ? body.email
      : 'financeiro@margemcerta.com.br';

  // 1. Mercado Pago Pix (when MERCADOPAGO_ACCESS_TOKEN is configured)
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (mpToken) {
    try {
      const forwardedProto = request.headers
        .get('x-forwarded-proto')
        ?.split(',')[0]
        ?.trim();
      const forwardedHost = request.headers
        .get('x-forwarded-host')
        ?.split(',')[0]
        ?.trim();
      const publicOrigin =
        process.env.NEXT_PUBLIC_APP_URL ||
        (forwardedProto && forwardedHost
          ? `${forwardedProto}://${forwardedHost}`
          : request.url);
      const mpNotificationUrl = publicOrigin.startsWith('https://')
        ? new URL('/api/billing/pix/webhook', publicOrigin).toString()
        : undefined;

      const idempotencyKey = `mc-pix-${body.organizationId || 'anon'}-${plan}-${Date.now()}`;
      const res = await fetch('https://api.mercadopago.com/v1/payments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${mpToken}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          transaction_amount: amountBRL,
          description: `MargemCerta — Plano ${entitlement.label} (${cycle === 'annual' ? 'Anual' : 'Mensal'})`,
          payment_method_id: 'pix',
          payer: { email: payerEmail },
          // Mercado Pago avisa este endereço quando o Pix for pago (só https).
          ...(mpNotificationUrl ? { notification_url: mpNotificationUrl } : {}),
          external_reference: JSON.stringify({
            organization_id: body.organizationId ?? null,
            plan_tier: plan,
          }),
        }),
      });

      const data = (await res.json()) as {
        id?: string | number;
        point_of_interaction?: {
          transaction_data?: {
            qr_code?: string;
            qr_code_base64?: string;
          };
        };
        message?: string;
      };

      const qrCode = data.point_of_interaction?.transaction_data?.qr_code;
      if (res.ok && data.id && qrCode) {
        return NextResponse.json({
          mode: 'live',
          provider: 'mercadopago',
          paymentId: String(data.id),
          amountBRL,
          qrCodeText: qrCode,
          qrCodeBase64:
            data.point_of_interaction?.transaction_data?.qr_code_base64 ?? null,
          expiresAt,
        });
      }
    } catch {
      // Fall through to Asaas or safe sandbox fallback
    }
  }

  // 2. Asaas Pix (when ASAAS_API_KEY is configured)
  const asaasKey = process.env.ASAAS_API_KEY;
  if (asaasKey) {
    try {
      const asaasBase =
        process.env.ASAAS_BASE_URL || 'https://api.asaas.com/v3';
      const dueDate = new Date().toISOString().slice(0, 10);
      const res = await fetch(`${asaasBase}/payments`, {
        method: 'POST',
        headers: {
          access_token: asaasKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          billingType: 'PIX',
          value: amountBRL,
          dueDate,
          description: `MargemCerta — Plano ${entitlement.label}`,
          externalReference: `${body.organizationId || 'demo'}:${plan}`,
        }),
      });

      const data = (await res.json()) as { id?: string; invoiceUrl?: string };
      if (res.ok && data.id) {
        const qrRes = await fetch(`${asaasBase}/payments/${data.id}/pixQrCode`, {
          headers: { access_token: asaasKey },
        });
        const qrData = (await qrRes.json()) as {
          payload?: string;
          encodedImage?: string;
        };
        if (qrRes.ok && qrData.payload) {
          return NextResponse.json({
            mode: 'live',
            provider: 'asaas',
            paymentId: data.id,
            amountBRL,
            qrCodeText: qrData.payload,
            qrCodeBase64: qrData.encodedImage ?? null,
            expiresAt,
          });
        }
      }
    } catch {
      // Fall through to safe sandbox fallback
    }
  }

  // 3. Sandbox Pix (somente desenvolvimento / BILLING_SANDBOX=true)
  if (!isBillingSandboxEnabled()) {
    return NextResponse.json(
      { error: BILLING_UNAVAILABLE_MESSAGE },
      { status: 503 }
    );
  }
  const paymentId = `pix_sim_${crypto.randomBytes(8).toString('hex')}`;
  const amountStr = amountBRL.toFixed(2);
  const qrCodeText = `00020126580014BR.GOV.BCB.PIX0136margemcerta-pix-${paymentId}52040000530398654${String(amountStr.length).padStart(2, '0')}${amountStr}5802BR5911MARGEMCERTA6009SAO PAULO62070503***6304A1B2`;

  return NextResponse.json({
    mode: 'sandbox',
    provider: 'pix_sandbox',
    paymentId,
    amountBRL,
    qrCodeText,
    qrCodeBase64: null,
    expiresAt,
  });
}
