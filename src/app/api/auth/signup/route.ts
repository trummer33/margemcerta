import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  isLegacyAuthEnabled,
  createSessionToken,
  registerUser,
} from '@/lib/server/auth-store';
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit';

export async function POST(request: Request) {
  if (!isLegacyAuthEnabled()) return NextResponse.json({error:"Autenticação local indisponível."},{status:404});
  const ip = getClientIp(request);
  const rate = checkRateLimit(`auth-signup:${ip}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Muitos cadastros em sequência. Aguarde alguns minutos.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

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

    const isHttps =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ===
        'https' || request.url.startsWith('https://');

    const response = NextResponse.json(
      { user: res.user, tenant: res.tenant },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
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
