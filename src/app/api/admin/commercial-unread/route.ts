import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { getConfiguredAdminAccess } from '@/lib/server/admin-gate';
import { commercialWatermark } from '@/lib/commercial-unread';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const respond = (count: number | null, status = 200) =>
    NextResponse.json({ count }, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return respond(null, 404);
    const auth = await createSupabaseServerClient();
    if (!auth) return respond(null, 404);
    const { data: claims, error: claimError } = await auth.auth.getClaims();
    const { data: user, error: userError } = await auth.auth.getUser();
    const access=getConfiguredAdminAccess(user.user?.id,claims?.claims);
    if (claimError || userError || access.gate!=='allowed' || access.role!=='owner') {
      return respond(null, 404);
    }
    const since = new URL(request.url).searchParams.get('since');
    const watermark = commercialWatermark(since);
    if (since !== null && !watermark) return respond(null, 400);
    const db = createSupabaseAdminClient();
    if (!db) return respond(null, 503);
    let query = db.from('commercial_leads_admin').select('id', { count: 'exact', head: true }).is('archived_at', null);
    if (watermark) query = query.gt('created_at', watermark);
    const result = await query;
    if (result.error || result.count === null) return respond(null, 503);
    return respond(Math.min(10, result.count));
  } catch {
    return respond(null, 503);
  }
}
