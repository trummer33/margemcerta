import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { evaluateAdminGate } from '@/lib/server/admin-gate';

export const dynamic = 'force-dynamic';

export async function GET() {
  const respond = (adminUserId: string | null) => NextResponse.json({adminUserId}, {headers: {'Cache-Control':'private, no-store'}});
  try {
    const id = process.env.MARGEM_ADMIN_USER_ID;
    if (!id) return respond(null);
    const auth = await createSupabaseServerClient();
    if (!auth) return respond(null);
    const {data:claims,error:claimError} = await auth.auth.getClaims();
    const {data:user,error:userError} = await auth.auth.getUser();
    if (claimError || userError || evaluateAdminGate(id,user.user?.id,claims?.claims) === 'denied') return respond(null);
    // This is navigation visibility only; /admin independently requires AAL2.
    return respond(user.user?.id ?? null);
  } catch {
    return respond(null);
  }
}
