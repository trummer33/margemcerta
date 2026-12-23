import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { evaluateAdminAccess, canManageCommercial } from '@/lib/server/admin-gate';
import { isCommercialAction, isCommercialLeadId, sameOriginMutation } from '@/lib/commercial-admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request: Request) {
  const respond = (ok: boolean, status = 200) =>
    NextResponse.json({ ok }, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
  try {
    if (!sameOriginMutation(request)) return respond(false, 403);
    const id = process.env.MARGEM_ADMIN_USER_ID;
    const traineeId = process.env.MARGEM_ADMIN_TRAINEE_USER_ID;
    if ((!id && !traineeId) || !process.env.SUPABASE_SERVICE_ROLE_KEY) return respond(false, 404);
    const auth = await createSupabaseServerClient();
    if (!auth) return respond(false, 404);
    const { data: claims, error: claimError } = await auth.auth.getClaims();
    const { data: user, error: userError } = await auth.auth.getUser();
    if (claimError || userError || !canManageCommercial(evaluateAdminAccess(id, traineeId, user.user?.id, claims?.claims))) return respond(false, 404);
    let body: unknown;
    try { body = await request.json(); } catch { return respond(false, 400); }
    if (!body || typeof body !== 'object' || !('id' in body) || !('action' in body) ||
        !isCommercialLeadId(body.id) || !isCommercialAction(body.action)) return respond(false, 400);
    const db = createSupabaseAdminClient();
    if (!db) return respond(false, 503);
    const result = await db.rpc('set_commercial_lead_admin_state', { p_lead: body.id, p_action: body.action });
    if (result.error) return respond(false, 503);
    return respond(result.data === true, result.data === true ? 200 : 404);
  } catch { return respond(false, 503); }
}
