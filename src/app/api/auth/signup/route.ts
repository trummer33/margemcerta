import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  registerUser,
} from '@/lib/server/auth-store';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      companyName?: string;
    };

    const res = registerUser({
      email: body.email ?? '',
      password: body.password ?? '',
      companyName: body.companyName ?? 'Minha Empresa',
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
      { status: 201 }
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
      { error: 'Não foi possível concluir o cadastro.' },
      { status: 400 }
    );
  }
}
