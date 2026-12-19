import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  getTenantForSession,
  verifySessionToken,
} from '@/lib/server/auth-store';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  const data = getTenantForSession(session);
  return NextResponse.json(
    {
      authenticated: true,
      user: data.user,
      tenant: data.tenant,
    },
    { status: 200 }
  );
}
