import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  deleteUserBySession,
  verifySessionToken,
} from '@/lib/server/auth-store';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isConfiguredFullAdmin } from '@/lib/server/admin-gate';
import { canDeleteUnlinkedAccount } from '@/lib/server/account-deletion';

export async function DELETE() {
  // 1. Supabase authenticated user deletion (requires service_role for auth.admin.deleteUser)
  const supabaseServer = await createSupabaseServerClient();
  const supabaseAdmin = createSupabaseAdminClient();

  if (supabaseServer) {
    try {
      const {
        data: { user },
      } = await supabaseServer.auth.getUser();

      if (user && !user.is_anonymous) {
        if (!supabaseAdmin) {
          return NextResponse.json(
            {
              error:
                'Exclusão automática requer SUPABASE_SERVICE_ROLE_KEY configurada no servidor.',
            },
            { status: 503 }
          );
        }

        // Organization deletion must never cascade from a generic user account
        // operation. Shared workspaces and payment records require a separate,
        // explicitly authorized archival/ownership workflow.
        if (isConfiguredFullAdmin(user.id)) {
          return NextResponse.json({error:'A conta administrativa deve ser tratada separadamente.'},{status:409});
        }
        const { data: memberships,error:membershipError } = await supabaseAdmin
          .from('organization_members')
          .select('organization_id')
          .eq('user_id',user.id)
          .limit(1);
        if (membershipError) return NextResponse.json({error:'Não foi possível verificar os vínculos desta conta.'},{status:503});
        if (!canDeleteUnlinkedAccount(user.id,process.env.MARGEM_ADMIN_USER_ID,memberships,membershipError)) {
          return NextResponse.json({error:'Esta conta possui uma empresa vinculada. Solicite a exclusão pelo atendimento para preservar dados compartilhados e registros financeiros.'},{status:409});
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
