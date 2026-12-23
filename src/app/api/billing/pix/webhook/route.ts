import { verifyMercadoPagoSignature } from '@/lib/server/mp-signature';
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { isBillingSandboxEnabled } from '@/lib/server/billing-mode';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(()=>({}));
    // Simulation has no access to real tenant data.
    if (body.provider==='pix_sandbox') return NextResponse.json({received:isBillingSandboxEnabled()},{status:isBillingSandboxEnabled()?200:401});
    const url=new URL(request.url);
    const secret=process.env.MERCADOPAGO_WEBHOOK_SECRET;
    if (!secret) return NextResponse.json({error:'Assinatura não configurada.'},{status:503});
    if (!verifyMercadoPagoSignature(request,secret)) { console.warn('mp_webhook_signature_rejected', { hasQueryId: url.searchParams.has('data.id'), hasBodyId: Boolean(body.data?.id), hasRequestId: request.headers.has('x-request-id'), hasSignature: request.headers.has('x-signature') }); return NextResponse.json({error:'Assinatura inválida.'},{status:401}); }
    const id=String(url.searchParams.get('data.id')??'');
    if (body.data?.id && String(body.data.id)!==id) return NextResponse.json({error:'Identificador divergente.'},{status:400});
    if (!/^\d+$/.test(id)) return NextResponse.json({error:'Notificação inválida.'},{status:400});
    const token=process.env.MERCADOPAGO_ACCESS_TOKEN;
    const admin=createSupabaseAdminClient();
    if (!token || !admin) return NextResponse.json({error:'Pagamento indisponível.'},{status:503});
    // Fetch the payment from the provider, never trust the webhook body.
    const res=await fetch('https://api.mercadopago.com/v1/payments/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    if (!res.ok) return NextResponse.json({error:'Não foi possível verificar pagamento.'},{status:503});
    const payment=await res.json();
    if (payment.status!=='approved') return NextResponse.json({received:true,ignored:'pending'});
    if (String(payment.id)!==id || payment.currency_id!=='BRL' || payment.payment_method_id!=='pix' || typeof payment.live_mode!=='boolean' || !Number.isFinite(payment.transaction_amount) || typeof payment.external_reference!=='string' || !/^[0-9a-f-]{36}$/i.test(payment.external_reference))
      return NextResponse.json({error:'Pagamento incompatível.'},{status:400});
    const test = !payment.live_mode;
    const isProduction = process.env.VERCEL_ENV === 'production' || (!process.env.VERCEL_ENV && process.env.NODE_ENV === 'production');
    if (test && (isProduction || process.env.MERCADOPAGO_TEST_MODE!=='true')) return NextResponse.json({received:true,ignored:'test_payment'});
    if (!test && process.env.BILLING_ENABLE_LIVE!=='true') return NextResponse.json({error:'Ativação indisponível.'},{status:503});
    const {data,error}=await admin.rpc('activate_verified_pix',{p_order:payment.external_reference,p_payment:id,p_amount_cents:Math.round(payment.transaction_amount*100),p_test:test});
    if (error) return NextResponse.json({error:'Confirmação pendente; o provedor pode reenviar.'},{status:503});
    return NextResponse.json({received:true,deduplicated:data==='already_paid'});
  } catch {
    return NextResponse.json({error:'Falha temporária de confirmação.'},{status:503});
  }
}
