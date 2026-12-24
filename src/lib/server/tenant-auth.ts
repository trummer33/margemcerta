import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function resolveTenant(request: Request, organizationId: unknown, ownerOnly = false) {
  if (typeof organizationId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId)) return null;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  const server = await createSupabaseServerClient();
  const auth = token ? await admin.auth.getUser(token) : await server?.auth.getUser();
  const user = auth?.data.user;
  if (!user || user.is_anonymous || auth?.error) return null;
  const {data, error} = await admin.from('organization_members').select('role').eq('organization_id', organizationId).eq('user_id', user.id).maybeSingle();
  if (error || !data || (ownerOnly && data.role !== 'owner')) return null;
  return {admin, user, organizationId};
}
