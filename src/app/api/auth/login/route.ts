import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  authenticateUser,
  createSessionToken,
} from '@/lib/server/auth-store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const res = authenticateUser({
      email: body.email ?? '',
      password: body.password ?? '',
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }

    const token = createSessionToken({
      userId: res.user.id,
      email: res.user.email,
      organizationId: res.tenant.organization.id,
    });

    const response = NextResponse.json(
      { user: res.user, tenant: res.tenant },
      { status: 200 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Não foi possível realizar o login.' },
      { status: 400 }
    );
  }
}
