import { NextResponse } from 'next/server';
import { resolveTenant } from '@/lib/server/tenant-auth';
import { canAccessPremium, summarizeScenario, type PremiumArea } from '@/lib/premium';
import type { Organization, Product, FixedCost } from '@/lib/types';
import type { SupabaseClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
const response = (data: unknown, status=200) => NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function rows<T>(db:SupabaseClient, table:string, orgId:string) {
  const result:T[]=[];
  for(let offset=0;;offset+=500){
    const {data,error}=await db.from(table).select('*').eq('organization_id',orgId).order('id').range(offset,offset+499);
    if(error) throw error;
    result.push(...(data as T[]));
    if(!data || data.length<500) break;
    if(offset>=49500) throw new Error('Catalog too large for live comparison');
  }
  return result;
}
async function summarize(db:SupabaseClient, org:Organization, price=0, cost=0, fee=0){
  const [products,fixed]=await Promise.all([rows<Product>(db,'products',org.id),rows<FixedCost>(db,'fixed_costs',org.id)]);
  const totalFixed=fixed.filter(x=>x.active).reduce((sum,x)=>sum+(Number(x.monthly_amount)||0),0);
  const units=products.reduce((sum,p)=>sum+Math.max(0,Number(p.monthly_units_sold)||0),0);
  const allocated=org.include_fixed_cost_allocation ? totalFixed/Math.max(units,Number(org.monthly_sales_estimate)||1,1) : 0;
  return {id:org.id,name:org.name,includesFixedCost:!!org.include_fixed_cost_allocation,...summarizeScenario(products,totalFixed,allocated,price,cost,fee)};
}
export async function GET(request:Request){
  try {
    const params=new URL(request.url).searchParams;
    const area=params.get('area') as PremiumArea;
    if(area!=='pro'&&area!=='multi')return response({error:'Área inválida.'},400);
    const tenant=await resolveTenant(request,params.get('organizationId'),area==='multi');
    if(!tenant)return response({error:'Sessão inválida ou sem acesso à empresa.'},401);
    const {data:org,error}=await tenant.admin.from('organizations').select('*').eq('id',tenant.organizationId).single();
    if(error||!org)return response({error:'Empresa indisponível.'},503);
    if(!canAccessPremium(org.plan_tier,org.subscription_status,org.current_period_end,area,Date.now(),org.billing_cycle))return response({error:'Este painel requer um plano ativo compatível.'},403);
    const number=(key:string)=>Number(params.get(key)??'0');
    const price=number('price'),cost=number('cost'),fee=number('fee');
    if(![price,cost,fee].every(Number.isFinite)||price< -90||price>100||cost< -90||cost>100||fee< -20||fee>20)return response({error:'Cenário fora dos limites.'},400);
    if(area==='pro')return response({area,units:[await summarize(tenant.admin,org,price,cost,fee)]});
    // Only organizations owned by this verified user; never arbitrary client-supplied IDs or unrelated memberships.
    const {data:members,error:memberError}=await tenant.admin.from('organization_members').select('organization_id').eq('user_id',tenant.user.id).eq('role','owner');
    if(memberError||!members)throw memberError??new Error('No memberships');
    const ids=[...new Set(members.map(m=>m.organization_id as string))];
    if(!ids.includes(tenant.organizationId))return response({error:'Acesso restrito ao proprietário.'},403);
    if(ids.length>100)return response({error:'Rede muito grande para a consulta atual.'},503);
    const {data:orgs,error:orgError}=await tenant.admin.from('organizations').select('*').in('id',ids).order('name');
    if(orgError||!orgs)throw orgError??new Error('No organizations');
    const units=[];
    for(let index=0;index<orgs.length;index+=4){units.push(...await Promise.all(orgs.slice(index,index+4).map(o=>summarize(tenant.admin,o,price,cost,fee))));}
    return response({area,units});
  }catch{return response({error:'Não foi possível calcular. Tente novamente.'},503);}
}
