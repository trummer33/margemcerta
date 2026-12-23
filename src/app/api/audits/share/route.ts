import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { resolveTenant } from '@/lib/server/tenant-auth';
import { auditResponse, createAuditLink } from '@/lib/server/audit-share';

export const dynamic='force-dynamic';
export const revalidate=0;

export async function POST(request: Request) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return auditResponse({error:'Serviço de links indisponível.'},503);
  return createAuditLink(request,resolveTenant);
}

export async function GET(request: Request) {
  const token=(new URL(request.url).searchParams.get('token')||'').trim();
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(token)) return auditResponse({error:'Link de auditoria inválido.'},400);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return auditResponse({error:'Serviço de links indisponível.'},503);
  try {
    const db=createSupabaseAdminClient();
    if (!db) return auditResponse({error:'Serviço de links indisponível.'},503);
    const {data,error}=await db.from('shared_audits').select('token,payload,expires_at,created_at').eq('token',token).maybeSingle();
    if (error) return auditResponse({error:'Serviço de links indisponível.'},503);
    if (!data) return auditResponse({error:'Diagnóstico não encontrado ou expirado.'},404);
    const expiry=Date.parse(data.expires_at);
    if (!Number.isFinite(expiry) || expiry<=Date.now()) return auditResponse({error:'Este link de auditoria expirou.'},410);
    return auditResponse({token:data.token,payload:data.payload,expiresAt:data.expires_at,createdAt:data.created_at});
  } catch {
    return auditResponse({error:'Serviço de links indisponível.'},503);
  }
}
