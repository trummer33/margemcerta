import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { resolveTenant } from './tenant-auth';
import type { Product, SalesChannel, FixedCost, Organization } from '../types';
import { calculateAuditData } from '../audit-calculations';
import { getPlanEntitlements } from '../plans';
import { subscriptionAccess } from '../renewal';
import type { SharedAuditSnapshot } from './audit-store';

const BODY_LIMIT = 262144;
const PAGE_SIZE = 500;
export const auditResponse = (data: unknown, status=200, extra: Record<string,string> = {}) =>
  NextResponse.json(data, {status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow', ...extra}});

async function boundedJson(request: Request): Promise<Record<string,unknown>> {
  const reader = request.body?.getReader();
  if (!reader) throw Error('Missing body');
  let size=0;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let result='';
  try {
    while (true) {
      const chunk=await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size>BODY_LIMIT) throw Error('Body too large');
      result += decoder.decode(chunk.value,{stream:true});
    }
    result += decoder.decode();
    const body=JSON.parse(result);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('Invalid body');
    return body;
  } finally {
    await reader.cancel().catch(()=>{});
  }
}

async function rows<T>(db: SupabaseClient, table: string, organizationId: string, limit: number): Promise<T[]> {
  const all:T[]=[];
  for (let offset=0; offset<=limit; offset+=PAGE_SIZE) {
    const {data,error}=await db.from(table).select('*').eq('organization_id',organizationId).order('created_at',{ascending:table!=='products'}).order('id').range(offset,offset+PAGE_SIZE-1);
    if (error || !data) throw Error('Database unavailable');
    all.push(...data as T[]);
    if (all.length>limit) throw Error('Report capacity exceeded');
    if (data.length<PAGE_SIZE) return all;
  }
  throw Error('Report capacity exceeded');
}

const finite = (value: number) => {
  if (!Number.isFinite(value) || Math.abs(value)>1e15) throw Error('Invalid calculation');
  return value;
};
export function buildAuditSnapshot(org: Organization, products: Product[], channels: SalesChannel[], fixed: FixedCost[], now: number): SharedAuditSnapshot {
  const costs=finite(fixed.filter(f=>f.active).reduce((sum,f)=>sum+Number(f.monthly_amount),0));
  const sold=products.reduce((sum,p)=>sum+Number(p.monthly_units_sold||0),0);
  const allocated=org.include_fixed_cost_allocation ? costs/Math.max(sold,Number(org.monthly_sales_estimate)||1) : 0;
  const result=calculateAuditData(products,channels,allocated,costs);
  return {
    source:'tenant_data',
    companyName: org.name.slice(0,100),
    generatedAt: new Date(now).toISOString(),
    taxRatePct: finite(Number(org.default_tax_rate)),
    totalSkus: result.items.length,
    dangerCount: result.dangerCount,
    totalMonthlyLossBRL: finite(result.totalMonthlyLoss),
    totalMonthlyUpsideBRL: finite(result.totalMonthlyUpside),
    totalMonthlyFixedCostsBRL: costs,
    top3ToAdjust: result.top3ToAdjust.map(i=>({
      name:i.product.name.slice(0,100),channelName:i.product.channel_name.slice(0,60),units:finite(i.units),
      currentPrice:finite(Number(i.product.selling_price)),idealPrice:i.current.idealPrice===null?null:finite(i.current.idealPrice),
      currentMarginPct:finite(i.current.netMarginPct),monthlyUpsideBRL:finite(i.monthlyUpside),
    })),
    skuWinners:result.items.slice(0,50).map(i=>({
      name:i.product.name.slice(0,100),sku:String(i.product.sku??'').slice(0,32),currentChannel:i.product.channel_name.slice(0,60),
      currentProfit:finite(i.current.netProfit),currentMarginPct:finite(i.current.netMarginPct),winningChannel:i.bestChannelName.slice(0,60),
      winningProfit:finite(i.bestProfit),winningMarginPct:finite(i.bestMarginPct),extraGainPerUnit:finite(i.channelGainPerUnit),
    })),
  };
}

export async function createAuditLink(request: Request, authenticate: typeof resolveTenant) {
  try {
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json') return auditResponse({error:'Formato inválido.'},400);
    if (request.headers.has('origin') && request.headers.get('origin')!==new URL(request.url).origin) return auditResponse({error:'Origem inválida.'},403);
    let body:Record<string,unknown>;
    try { body=await boundedJson(request); } catch { return auditResponse({error:'Dados do diagnóstico inválidos.'},400); }
    const ttl=body.ttlHours ?? 72;
    if (typeof ttl!=='number' || !Number.isSafeInteger(ttl) || ttl<1 || ttl>168) return auditResponse({error:'Validade inválida.'},400);
    const tenant=await authenticate(request,body.organizationId);
    if (!tenant) return auditResponse({error:'Entre em sua conta e selecione uma empresa autorizada.'},401);
    const {admin,organizationId,user}=tenant;
    const {data:org,error}=await admin.from('organizations').select('id,name,default_tax_rate,include_fixed_cost_allocation,monthly_sales_estimate,plan_tier,subscription_status,current_period_end,billing_cycle').eq('id',organizationId).single();
    if (error || !org) return auditResponse({error:'Empresa indisponível.'},503);
    const tier=subscriptionAccess(org.subscription_status,org.current_period_end,org.billing_cycle)?org.plan_tier:'demo';
    if (!getPlanEntitlements(tier).allowAuditShareLink) return auditResponse({error:'Seu plano não permite gerar links.'},403);
    const now=Date.now();
    // Cheap precheck before calculation; the RPC applies the same quota atomically.
    const count=await admin.from('shared_audits').select('token',{count:'exact',head:true}).eq('organization_id',organizationId).gt('created_at',new Date(now-600000).toISOString());
    if (count.error || count.count===null) return auditResponse({error:'Não foi possível verificar o limite de links.'},503);
    if (count.count>=15) return auditResponse({error:'Limite temporário de links atingido. Aguarde alguns minutos.'},429,{'Retry-After':'600'});
    const [products,channels,fixed]=await Promise.all([
      rows<Product>(admin,'products',organizationId,10000),
      rows<SalesChannel>(admin,'sales_channels',organizationId,200),
      rows<FixedCost>(admin,'fixed_costs',organizationId,10000),
    ]);
    const snapshot=buildAuditSnapshot(org as Organization,products,channels,fixed,now);
    const token=crypto.randomBytes(18).toString('base64url');
    const expiresAt=new Date(now+ttl*3600000).toISOString();
    const saved=await admin.rpc('create_verified_audit_link',{p_org:organizationId,p_user:user.id,p_token:token,p_payload:snapshot,p_expires:expiresAt});
    if (saved.error || (saved.data!==true && saved.data!==false)) return auditResponse({error:'Não foi possível salvar o link. Tente novamente.'},503);
    if (!saved.data) return auditResponse({error:'Limite temporário de links atingido. Aguarde alguns minutos.'},429,{'Retry-After':'600'});
    return auditResponse({token,sharePath:'/auditoria/publica/'+token,expiresAt},201);
  } catch {
    return auditResponse({error:'Não foi possível gerar o relatório. Tente novamente.'},503);
  }
}
