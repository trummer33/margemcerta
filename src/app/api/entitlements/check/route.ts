import { NextResponse } from 'next/server';
import { getPlanEntitlements } from '@/lib/plans';
import { resolveTenant } from '@/lib/server/tenant-auth';
import { subscriptionAccess } from '@/lib/renewal';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {action, organizationId} = body;
    if (!['create_product','import_products','export_report'].includes(action))
      return NextResponse.json({allowed:false,error:'Operação inválida.'},{status:400});
    const tenant = await resolveTenant(request, organizationId);
    if (!tenant) return NextResponse.json({allowed:false,error:'Sessão ou empresa inválida.'},{status:401});
    const {admin, user} = tenant;
    if (action === 'export_report') {
      const {data, error} = await admin.rpc('consume_report_export', {p_org:organizationId,p_user:user.id});
      if (error) return NextResponse.json({allowed:false,error:'Não foi possível registrar a exportação.'},{status:503});
      if (data === -1) return NextResponse.json({allowed:false,error:'Limite mensal de exportações atingido.'},{status:403});
      return NextResponse.json({allowed:true,exportsUsed:data});
    }
    const addition = body.requestedAddition ?? 1;
    if (!Number.isSafeInteger(addition) || addition < 1) return NextResponse.json({allowed:false,error:'Quantidade inválida.'},{status:400});
    const [org,count] = await Promise.all([
      admin.from('organizations').select('plan_tier,subscription_status,current_period_end,billing_cycle').eq('id',organizationId).single(),
      admin.from('products').select('id',{count:'exact',head:true}).eq('organization_id',organizationId),
    ]);
    if (org.error || count.error || !org.data || count.count === null) throw new Error('Database unavailable');
    const tier = subscriptionAccess(org.data.subscription_status,org.data.current_period_end,org.data.billing_cycle) ? org.data.plan_tier : 'demo';
    const limits=getPlanEntitlements(tier);
    const allowed=limits.maxProducts===null || count.count+addition<=limits.maxProducts;
    return NextResponse.json({allowed,limits,...(!allowed?{error:'Limite de produtos do plano atingido.'}:{})},{status:allowed?200:403});
  } catch {
    return NextResponse.json({allowed:false,error:'Não foi possível verificar os limites.'},{status:503});
  }
}
