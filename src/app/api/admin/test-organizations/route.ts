import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { evaluateAdminGate } from '@/lib/server/admin-gate';
import { sameOriginMutation, isCommercialLeadId } from '@/lib/commercial-admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request: Request) {
  const respond = (ok: boolean, status = 200) => NextResponse.json({ ok }, {status, headers: {'Cache-Control':'private, no-store', Vary:'Cookie'}});
  try {
    if (!sameOriginMutation(request)) return respond(false,403);
    if (!process.env.MARGEM_ADMIN_USER_ID || !process.env.SUPABASE_SERVICE_ROLE_KEY) return respond(false,404);
    const auth = await createSupabaseServerClient();
    if (!auth) return respond(false,404);
    const {data: claims, error: claimError} = await auth.auth.getClaims();
    const {data: user, error: userError} = await auth.auth.getUser();
    if (claimError || userError || evaluateAdminGate(process.env.MARGEM_ADMIN_USER_ID,user.user?.id,claims?.claims) !== 'allowed' || !user.user?.id) return respond(false,404);
    let body: unknown;
    try { body = await request.json(); } catch { return respond(false,400); }
    if (!body || typeof body !== 'object' || !('id' in body) || !isCommercialLeadId(body.id) || !('action' in body) || !('confirm' in body)) return respond(false,400);
    const actions = { archive:'ARQUIVAR',restore:'RESTAURAR',mark:'MARCAR',unmark:'DESMARCAR' } as const;
    if (typeof body.action!=='string' || !Object.hasOwn(actions,body.action)) return respond(false,400);
    if (body.confirm !== actions[body.action as keyof typeof actions]) return respond(false,400);
    const db = createSupabaseAdminClient();
    if (!db) return respond(false,503);
    const result = await db.rpc('set_admin_test_organization_archive',{p_org:body.id,p_admin:user.user.id,p_action:body.action});
    if (result.error) return respond(false,503);
    return respond(result.data === true,result.data === true ? 200 : 409);
  } catch { return respond(false,503); }
}
