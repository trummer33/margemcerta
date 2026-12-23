import { NextResponse } from 'next/server';
import { resolveTenant } from '@/lib/server/tenant-auth';

export async function GET(request: Request) {
  const organizationId=new URL(request.url).searchParams.get('organizationId');
  const tenant=await resolveTenant(request,organizationId);
  if (!tenant) return NextResponse.json({error:'Sessão ou empresa inválida.'},{status:401});
  const {data,error}=await tenant.admin.from('organizations').select('plan_tier,subscription_status,current_period_end').eq('id',tenant.organizationId).single();
  if (error || !data) return NextResponse.json({error:'Plano indisponível.'},{status:503});
  const expired = data.current_period_end && Date.parse(data.current_period_end)<=Date.now();
  return NextResponse.json({planTier:data.subscription_status==='active'&&!expired?data.plan_tier:'demo',subscriptionStatus:expired?'inactive':data.subscription_status,currentPeriodEnd:data.current_period_end});
}
