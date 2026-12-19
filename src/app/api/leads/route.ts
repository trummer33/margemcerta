import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { formatSupabaseError } from '@/lib/supabase/errors';

const ALLOWED_PLANS = new Set(['essencial', 'pro', 'multi_loja']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`leads:${ip}`, 5, 10 * 60 * 1000);

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          'Muitas solicitações enviadas em sequência. Aguarde alguns minutos e tente novamente.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: 'Corpo da requisição inválido.' },
      { status: 400 }
    );
  }

  // Honeypot check against automated bots
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true, id: 'accepted' }, { status: 201 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const whatsapp =
    typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 30) : '';
  const companyName =
    typeof body.company_name === 'string'
      ? body.company_name.trim().slice(0, 120)
      : 'Minha Empresa';
  const planInterest =
    typeof body.plan_interest === 'string' &&
    ALLOWED_PLANS.has(body.plan_interest)
      ? body.plan_interest
      : 'pro';
  const organizationId =
    typeof body.organization_id === 'string' &&
    /^[0-9a-f-]{36}$/i.test(body.organization_id)
      ? body.organization_id
      : null;

  if (name.length < 2 || name.length > 120) {
    return NextResponse.json(
      { error: 'Informe seu nome completo (mínimo 2 caracteres).' },
      { status: 400 }
    );
  }

  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    return NextResponse.json(
      { error: 'Informe um endereço de e-mail corporativo válido.' },
      { status: 400 }
    );
  }

  if (whatsapp && !/^[0-9+\-() ]{8,30}$/.test(whatsapp)) {
    return NextResponse.json(
      { error: 'Formato de WhatsApp inválido. Use apenas números e DDD.' },
      { status: 400 }
    );
  }

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('commercial_leads')
        .insert({
          organization_id: organizationId,
          name,
          email,
          whatsapp,
          company_name: companyName,
          plan_interest: planInterest,
        })
        .select('id')
        .single();

      if (error) {
        return NextResponse.json(
          { error: formatSupabaseError(error) },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { ok: true, id: data.id },
        {
          status: 201,
          headers: { 'X-RateLimit-Remaining': String(rate.remaining) },
        }
      );
    } catch (err) {
      return NextResponse.json(
        { error: formatSupabaseError(err) },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { ok: true, id: `lead_${crypto.randomBytes(6).toString('hex')}` },
    {
      status: 201,
      headers: { 'X-RateLimit-Remaining': String(rate.remaining) },
    }
  );
}
