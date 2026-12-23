import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getPlanEntitlements, type PlanTier } from '@/lib/plans';
import { BILLING_UNAVAILABLE_MESSAGE, isBillingSandboxEnabled, isLivePixEnabled, canConfirmLivePix } from '@/lib/server/billing-mode';
import { resolveTenant } from '@/lib/server/tenant-auth';

const paidPlans = new Set(['essencial','pro','multi_loja']);
export async function POST(request: Request) {
  try {
    const { plan, cycle, organizationId, pilotPayment } = await request.json();
    if (!paidPlans.has(plan) || !['monthly','annual'].includes(cycle)) return NextResponse.json({error:'Plano ou período inválido.'},{status:400});
    const tenant = await resolveTenant(request, organizationId, true);
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const test = process.env.MERCADOPAGO_TEST_MODE === 'true';
    const isProduction = process.env.VERCEL_ENV === 'production' || (!process.env.VERCEL_ENV && process.env.NODE_ENV === 'production');
    const amount = getPlanEntitlements(plan as PlanTier).monthlyPriceBRL;
    if (pilotPayment === true) return NextResponse.json({error:'Piloto indisponivel.'},{status:403});
    const amountBRL = cycle === 'annual' ? Math.round(amount * 0.8) * 12 : amount;
    const expiresAt = new Date(Date.now()+45*60*1000).toISOString();
    if (!tenant || !tenant.user.email) {
      if (isBillingSandboxEnabled()) return NextResponse.json({mode:'sandbox',provider:'pix_sandbox',paymentId:'pix_sim_'+crypto.randomUUID(),amountBRL,qrCodeText:'SIMULACAO SEM VALOR',qrCodeBase64:null,expiresAt});
      console.warn('mp_pix_checkout_blocked', {reason:'tenant_session'});
      return NextResponse.json({error:'Sessão inválida ou sem permissão de proprietário. Entre novamente.'},{status:401});
    }
    if (!mpToken || !process.env.MERCADOPAGO_WEBHOOK_SECRET || (test && isProduction) || (!test && !isLivePixEnabled(tenant.user.email))) {
      console.warn('mp_pix_checkout_blocked', {reason:'configuration',hasToken:!!mpToken,hasWebhookSecret:!!process.env.MERCADOPAGO_WEBHOOK_SECRET,testMode:test,production:isProduction,liveAllowed:isLivePixEnabled(tenant.user.email)});
      return NextResponse.json({error:BILLING_UNAVAILABLE_MESSAGE},{status:503});
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!appUrl || !appUrl.startsWith('https://')) return NextResponse.json({error:'Endereço de pagamento não configurado.'},{status:503});
    const id=crypto.randomUUID();
    const {error:orderError}=await tenant.admin.from('billing_orders').insert({id,organization_id:tenant.organizationId,plan_tier:plan,cycle,amount_cents:Math.round(amountBRL*100),test_mode:test});
    if (orderError) throw orderError;
    const res=await fetch('https://api.mercadopago.com/v1/payments',{
      method:'POST',
      headers:{Authorization:'Bearer '+mpToken,'Content-Type':'application/json','X-Idempotency-Key':id},
      body:JSON.stringify({transaction_amount:amountBRL,description:'MargemCerta - '+getPlanEntitlements(plan).label+' ('+cycle+')',payment_method_id:'pix',payer:{email:tenant.user.email},notification_url:new URL('/api/billing/pix/webhook',appUrl).toString(),external_reference:id,date_of_expiration:expiresAt}),
    });
    const data=await res.json();
    const qr=data.point_of_interaction?.transaction_data;
    if (!res.ok || !data.id || !qr?.qr_code) return NextResponse.json({error:'O Mercado Pago não conseguiu gerar o Pix.'},{status:502});
    const {error}=await tenant.admin.from('billing_orders').update({provider_payment_id:String(data.id)}).eq('id',id).select('id').single();
    if (error) throw error;
    return NextResponse.json({mode:'live',provider:'mercadopago',paymentId:String(data.id),amountBRL,qrCodeText:qr.qr_code,qrCodeBase64:qr.qr_code_base64??null,expiresAt,testMode:test});
  } catch {
    return NextResponse.json({error:'Não foi possível iniciar o pagamento. Tente novamente.'},{status:503});
  }
}

export async function GET(request: Request) {
  const params=new URL(request.url).searchParams;
  const tenant=await resolveTenant(request,params.get('organizationId'),params.get('pilot')==='1');
  if (!tenant) return NextResponse.json({error:'Sessão inválida.'},{status:401});
  if (params.get('pilot')==='1') return NextResponse.json({pilot:false});
  const id=params.get('paymentId');
  if (!id || !/^\d+$/.test(id)) return NextResponse.json({error:'Pagamento inválido.'},{status:400});
  const {data,error}=await tenant.admin.from('billing_orders').select('id,amount_cents,paid_at,test_mode').eq('provider_payment_id',id).eq('organization_id',tenant.organizationId).maybeSingle();
  if (error || !data) return NextResponse.json({error:'Pagamento não localizado.'},{status:404});
  if (data.paid_at) return NextResponse.json({paid:true,testMode:data.test_mode});
  // Authenticated polling can reconcile a missed webhook, but only by consulting
  // the provider directly and matching the exact order stored for this tenant.
  const token=process.env.MERCADOPAGO_ACCESS_TOKEN;
  const isProduction=process.env.VERCEL_ENV==='production' || (!process.env.VERCEL_ENV && process.env.NODE_ENV==='production');
  const canCheck=data.test_mode ? !isProduction && process.env.MERCADOPAGO_TEST_MODE==='true' : canConfirmLivePix();
  if (token && canCheck) {
    try {
      const res=await fetch('https://api.mercadopago.com/v1/payments/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      if (res.ok) {
        const payment=await res.json();
        if (payment.status==='approved' && String(payment.id)===id && payment.external_reference===data.id && payment.currency_id==='BRL' && payment.payment_method_id==='pix' && typeof payment.live_mode==='boolean' && (!payment.live_mode)===data.test_mode && Number.isFinite(payment.transaction_amount) && Math.round(payment.transaction_amount*100)===data.amount_cents) {
          const {error:activationError}=await tenant.admin.rpc('activate_verified_pix',{p_order:data.id,p_payment:id,p_amount_cents:data.amount_cents,p_test:data.test_mode});
          if (!activationError) return NextResponse.json({paid:true,testMode:data.test_mode});
          console.warn('mp_pix_reconcile_activation_failed');
        }
      }
    } catch { console.warn('mp_pix_reconcile_provider_unavailable'); }
  }
  return NextResponse.json({paid:false,testMode:data.test_mode});
}
