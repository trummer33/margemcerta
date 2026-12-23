import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getPlanEntitlements, type PlanTier } from '@/lib/plans';
import { BILLING_UNAVAILABLE_MESSAGE, isBillingSandboxEnabled, isLivePixEnabled, canConfirmLivePix } from '@/lib/server/billing-mode';
import { resolveTenant } from '@/lib/server/tenant-auth';
import { reconcilePixOrder } from '@/lib/server/pix-reconciliation';
import { pixProviderRequest, type ReservedPixOrder } from '@/lib/server/pix-reservation';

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
    const simulatedExpiresAt = new Date(Date.now()+45*60*1000).toISOString();
    if (!tenant || !tenant.user.email) {
      if (isBillingSandboxEnabled()) return NextResponse.json({mode:'sandbox',provider:'pix_sandbox',paymentId:'pix_sim_'+crypto.randomUUID(),amountBRL,qrCodeText:'SIMULACAO SEM VALOR',qrCodeBase64:null,expiresAt:simulatedExpiresAt});
      console.warn('mp_pix_checkout_blocked', {reason:'tenant_session'});
      return NextResponse.json({error:'Sessão inválida ou sem permissão de proprietário. Entre novamente.'},{status:401});
    }
    if (!mpToken || !process.env.MERCADOPAGO_WEBHOOK_SECRET || (test && isProduction) || (!test && !isLivePixEnabled(tenant.user.email))) {
      console.warn('mp_pix_checkout_blocked', {reason:'configuration',hasToken:!!mpToken,hasWebhookSecret:!!process.env.MERCADOPAGO_WEBHOOK_SECRET,testMode:test,production:isProduction,liveAllowed:isLivePixEnabled(tenant.user.email)});
      return NextResponse.json({error:BILLING_UNAVAILABLE_MESSAGE},{status:503});
    }
    const {data:org,error:orgError}=await tenant.admin.from('organizations').select('internal_license').eq('id',tenant.organizationId).single();
    if (orgError || !org) return NextResponse.json({error:'Não foi possível verificar a licença.'},{status:503});
    if (org.internal_license) return NextResponse.json({error:'Sua empresa já possui licença interna Multi-Loja; nenhum pagamento é necessário.'},{status:409});
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!appUrl || !appUrl.startsWith('https://')) return NextResponse.json({error:'Endereço de pagamento não configurado.'},{status:503});
    // Reserve a durable order before contacting the provider. Retried requests
    // reuse its UUID as the Mercado Pago idempotency key across server instances.
    const {data:reserved,error:orderError}=await tenant.admin.rpc('reserve_pix_order',{
      p_organization:tenant.organizationId,p_plan:plan,p_cycle:cycle,
      p_amount_cents:Math.round(amountBRL*100),p_test:test,p_new_id:crypto.randomUUID(),
    }).single();
    if (orderError || !reserved) throw orderError ?? new Error('No order reserved');
    const order=reserved as ReservedPixOrder;
    const id=order.id;
    const expiresAt=new Date(order.expires_at).toISOString();
    const res=await fetch(...pixProviderRequest(order,mpToken,appUrl,tenant.user.email,plan as PlanTier,cycle,amountBRL));
    const data=await res.json();
    const qr=data.point_of_interaction?.transaction_data;
    if (!res.ok || !/^\d+$/.test(String(data.id)) || data.external_reference!==id ||
      data.currency_id!=='BRL' || data.payment_method_id!=='pix' ||
      data.live_mode!==!test || Math.round(Number(data.transaction_amount)*100)!==Math.round(amountBRL*100) ||
      (order.provider_payment_id && String(data.id)!==order.provider_payment_id)) {
      return NextResponse.json({error:'Não foi possível confirmar esta cobrança com o Mercado Pago. Tente novamente.'},{status:502});
    }
    // Only link a provider ID if unset or already identical.
    const {error}=await tenant.admin.from('billing_orders').update({provider_payment_id:String(data.id)})
      .eq('id',id).or('provider_payment_id.is.null,provider_payment_id.eq.'+String(data.id)).select('id').single();
    if (error) throw error;
    if (data.status==='approved') {
      await reconcilePixOrder(tenant.admin,mpToken,{id,provider_payment_id:String(data.id),amount_cents:Math.round(amountBRL*100),test_mode:test});
      return NextResponse.json({error:'Este Pix já foi pago. Confira o plano ativo.'},{status:409});
    }
    if (!['pending','in_process'].includes(data.status) || !qr?.qr_code) {
      return NextResponse.json({error:'Este Pix está indisponível. Aguarde o vencimento antes de tentar novamente.'},{status:409});
    }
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
  if (token && canCheck && await reconcilePixOrder(tenant.admin, token, {...data, provider_payment_id:id})) {
    return NextResponse.json({paid:true,testMode:data.test_mode});
  }
  return NextResponse.json({paid:false,testMode:data.test_mode});
}
