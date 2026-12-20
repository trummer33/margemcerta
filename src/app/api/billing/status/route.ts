import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  getTenantForSession,
  verifySessionToken,
} from '@/lib/server/auth-store';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const organizationId = searchParams.get('organizationId')?.trim() || null;

  const supabase = createSupabaseAdminClient();
  if (
    supabase &&
    organizationId &&
    /^[0-9a-f-]{36}$/i.test(organizationId) &&
    organizationId !== '00000000-0000-0000-0000-000000000001'
  ) {
    try {
      const { data } = await supabase
        .from('organizations')
        .select('plan_tier, subscription_status')
        .eq('id', organizationId)
        .maybeSingle();

      if (data?.plan_tier) {
        return NextResponse.json(
          {
            planTier: data.plan_tier,
            subscriptionStatus: data.subscription_status || 'active',
          },
          { status: 200 }
        );
      }
    } catch {
      // Fall through to local session check
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (session) {
    const data = getTenantForSession(session);
    return NextResponse.json(
      {
        planTier: data.tenant.organization.plan_tier || 'essencial',
        subscriptionStatus:
          data.tenant.organization.subscription_status || 'active',
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    { planTier: null, subscriptionStatus: null },
    { status: 200 }
  );
}
