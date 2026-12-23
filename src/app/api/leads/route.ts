import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { resolveTenant } from '@/lib/server/tenant-auth';

const ALLOWED_PLANS = new Set(['essencial', 'pro', 'multi_loja']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  const ip = process.env.VERCEL ? (request.headers.get("x-vercel-forwarded-for") || getClientIp(request)).split(",")[0].trim() : getClientIp(request);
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
  if (!supabase || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({error:'Não foi possível receber o pedido no momento.'},{status:503});
  }
  // Do not allow unauthenticated users to associate a lead with another company.
  const tenant = organizationId ? await resolveTenant(request,organizationId) : null;
  // The database enforces a shared limit across serverless instances.
  const ipHash=crypto.createHash('sha256').update(ip).digest('hex');
  try {
    const {data,error}=await supabase.rpc('submit_commercial_lead',{
      p_ip_hash:ipHash,p_name:name,p_email:email,p_whatsapp:whatsapp,
      p_company:companyName,p_plan:planInterest,p_organization:tenant?.organizationId??null,
    });
    if(error) return NextResponse.json({error:'Não foi possível registrar seu pedido. Tente novamente.'},{status:503});
    if(!data) return NextResponse.json({error:'Muitas solicitações. Aguarde alguns minutos.'},{status:429,headers:{'Retry-After':'600'}});
    return NextResponse.json({ok:true,id:'accepted'},{status:201});
  } catch {
    return NextResponse.json({error:'Não foi possível registrar seu pedido. Tente novamente.'},{status:503});
  }
}
