import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getConfiguredAdminAccess } from '@/lib/server/admin-gate';

export const dynamic = 'force-dynamic';

export async function GET() {
  const respond = (adminUserId: string | null, role: 'owner'|'trainee'|null=null, identity: 'primary'|'secondary'|null=null) => NextResponse.json({adminUserId,role,identity}, {headers: {'Cache-Control':'private, no-store'}});
  try {
    const id = process.env.MARGEM_ADMIN_USER_ID;
    const traineeId = process.env.MARGEM_ADMIN_TRAINEE_USER_ID;
    if (!id && !traineeId) return respond(null);
    const auth = await createSupabaseServerClient();
    if (!auth) return respond(null);
    const {data:claims,error:claimError} = await auth.auth.getClaims();
    const {data:user,error:userError} = await auth.auth.getUser();
    if (claimError || userError) return respond(null);
    const access=getConfiguredAdminAccess(user.user?.id,claims?.claims);
    if (access.gate==='denied') return respond(null);
    // This is navigation visibility only; /admin independently requires AAL2.
    return respond(user.user?.id ?? null,access.role,user.user?.id===id?'primary':'secondary');
  } catch {
    return respond(null);
  }
}
