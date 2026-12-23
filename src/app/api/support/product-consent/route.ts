import { NextResponse } from 'next/server';
import { resolveTenant } from '@/lib/server/tenant-auth';
import { sameOriginMutation, isCommercialLeadId } from '@/lib/commercial-admin';
import { configuredSupportAdmins } from '@/lib/server/admin-gate';

export const dynamic='force-dynamic';
export const revalidate=0;
const respond=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie'}});

export async function GET(request:Request) {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return respond({error:'Indisponível.'},503);
    const tenant=await resolveTenant(request,new URL(request.url).searchParams.get('organizationId'),true);
    if (!tenant) return respond({error:'Apenas o proprietário da empresa pode autorizar suporte.'},403);
    const {data,error}=await tenant.admin.from('support_product_consents').select('granted_to,expires_at,revoked_at').eq('organization_id',tenant.organizationId).maybeSingle();
    if (error) return respond({error:'Não foi possível consultar a autorização.'},503);
    const admins=configuredSupportAdmins();
    const enabled=admins.length>0;
    const selected=admins.find(a=>a.id===data?.granted_to);
    const active=!!(selected && data && !data.revoked_at && Date.parse(data.expires_at)>Date.now());
    // Do not reveal the administrator UUID or other organization information.
    return respond({enabled,active,expiresAt:active?data!.expires_at:null,...(admins.some(a=>a.target==='secondary')?{targets:admins.map(a=>a.target),activeTarget:active?selected?.target:null}:{})});
  } catch { return respond({error:'Não foi possível consultar a autorização.'},503); }
}
export async function POST(request:Request) {
  try {
    if (!sameOriginMutation(request)) return respond({error:'Origem inválida.'},403);
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return respond({error:'Indisponível.'},503);
    let body:unknown;
    try { body=await request.json(); } catch { return respond({error:'Dados inválidos.'},400); }
    if (!body || typeof body!=='object' || !('organizationId' in body) || !('action' in body) || !isCommercialLeadId(body.organizationId) || (body.action!=='grant' && body.action!=='revoke')) return respond({error:'Dados inválidos.'},400);
    const tenant=await resolveTenant(request,body.organizationId,true);
    if (!tenant) return respond({error:'Apenas o proprietário pode autorizar suporte.'},403);
    const admins=configuredSupportAdmins();
    const enabled=admins.length>0;
    const target='target' in body ? body.target : 'primary';
    if(target!=='primary'&&target!=='secondary') return respond({error:'Administrador inválido.'},400);
    const selected=admins.find(a=>a.target===target);
    if (body.action==='grant' && !selected) return respond({error:'Suporte indisponível.'},503);
    const {data,error}=await tenant.admin.rpc('set_support_product_consent',{p_org:tenant.organizationId,p_user:tenant.user.id,p_admin:body.action==='grant'?selected!.id:admins[0]?.id??null,p_action:body.action});
    if (error || (body.action==='grant' && (typeof data!=='string'||!Number.isFinite(Date.parse(data))))) return respond({error:'Não foi possível atualizar a autorização.'},503);
    return respond({enabled,active:body.action==='grant',expiresAt:body.action==='grant'?data:null,...(admins.some(a=>a.target==='secondary')?{targets:admins.map(a=>a.target),activeTarget:body.action==='grant'?selected?.target:null}:{})});
  } catch { return respond({error:'Não foi possível atualizar a autorização.'},503); }
}
