import { NextResponse } from 'next/server';
import { resolveTenant } from '@/lib/server/tenant-auth';
import { subscriptionAccess } from '@/lib/renewal';
import { canConfirmLivePix } from '@/lib/server/billing-mode';
import { fetchApprovedPix, activateRecoveredPix } from '@/lib/server/pix-reconciliation';

export async function GET(request: Request) {
  const organizationId=new URL(request.url).searchParams.get('organizationId');
  const tenant=await resolveTenant(request,organizationId);
  if (!tenant) return NextResponse.json({error:'Sessão ou empresa inválida.'},{status:401});
  // Recover unpaid real orders belonging to this organization, even after a
  // checkout is closed. A provider-approved exact match is still required.
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (token && canConfirmLivePix() && process.env.VERCEL_ENV !== 'preview' && process.env.MERCADOPAGO_TEST_MODE !== 'true') {
    const {data:pending}=await tenant.admin.from('billing_orders')
      .select('id,provider_payment_id,amount_cents,test_mode')
      .eq('organization_id',tenant.organizationId).eq('test_mode',false)
      .is('paid_at',null).not('provider_payment_id','is',null)
      .gte('created_at',new Date(Date.now()-7*24*60*60*1000).toISOString())
      .order('created_at',{ascending:true}).limit(10);
    if (pending) {
      // Resolve older orders first so an approved upgrade is not overwritten
      // by a concurrent older order in this recovery pass.
      for (let start=0; start<pending.length; start+=5) {
        const batch=pending.slice(start,start+5);
        const approved=await Promise.all(batch.map(order=>fetchApprovedPix(token,order)));
        for (let i=0;i<batch.length;i++) {
          if (approved[i]) await activateRecoveredPix(tenant.admin,batch[i]);
        }
      }
    }
  }
  const {data,error}=await tenant.admin.from('organizations').select('plan_tier,subscription_status,current_period_end,billing_cycle').eq('id',tenant.organizationId).single();
  if (error || !data) return NextResponse.json({error:'Plano indisponível.'},{status:503});
  const allowed = subscriptionAccess(data.subscription_status,data.current_period_end,data.billing_cycle);
  return NextResponse.json({planTier:allowed?data.plan_tier:'demo',subscribedPlanTier:data.plan_tier,subscriptionStatus:data.subscription_status,currentPeriodEnd:data.current_period_end,billingCycle:data.billing_cycle});
}
