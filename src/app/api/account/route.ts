import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  deleteUserBySession,
  verifySessionToken,
} from '@/lib/server/auth-store';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function DELETE() {
  // 1. Supabase authenticated user deletion (requires service_role for auth.admin.deleteUser)
  const supabaseServer = await createSupabaseServerClient();
  const supabaseAdmin = createSupabaseAdminClient();

  if (supabaseServer) {
    try {
      const {
        data: { user },
      } = await supabaseServer.auth.getUser();

      if (user) {
        if (!supabaseAdmin) {
          return NextResponse.json(
            {
              error:
                'Exclusão automática requer SUPABASE_SERVICE_ROLE_KEY configurada no servidor.',
            },
            { status: 503 }
          );
        }

        const { data: memberships } = await supabaseAdmin
          .from('organization_members')
          .select('organization_id')
          .eq('user_id', user.id);

        const orgIds = (memberships ?? []).map((m) => m.organization_id);
        if (orgIds.length > 0) {
          await supabaseAdmin
            .from('organizations')
            .delete()
            .in('id', orgIds);
        }

        const { error: deleteErr } =
          await supabaseAdmin.auth.admin.deleteUser(user.id);
        if (deleteErr) {
          return NextResponse.json(
            { error: 'Não foi possível excluir sua conta agora.' },
            { status: 500 }
          );
        }

        return NextResponse.json({ deleted: true }, { status: 200 });
      }
    } catch {
      return NextResponse.json(
        { error: 'Erro ao processar exclusão de conta.' },
        { status: 500 }
      );
    }
  }

  // 2. Local session user deletion (when operating without Supabase)
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  deleteUserBySession(session);
  const response = NextResponse.json({ deleted: true }, { status: 200 });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
