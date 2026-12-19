import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  saveTenantForSession,
  verifySessionToken,
  type TenantSnapshot,
} from '@/lib/server/auth-store';

export async function PUT(request: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<TenantSnapshot>;
    if (!body?.organization) {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    }

    const saved = saveTenantForSession(session.organizationId, {
      organization: body.organization,
      channels: Array.isArray(body.channels) ? body.channels : [],
      fixedCosts: Array.isArray(body.fixedCosts) ? body.fixedCosts : [],
      products: Array.isArray(body.products) ? body.products : [],
      priceAdjustments: Array.isArray(body.priceAdjustments)
        ? body.priceAdjustments
        : [],
      reconciliations: Array.isArray(body.reconciliations)
        ? body.reconciliations
        : [],
    });

    return NextResponse.json({ ok: true, tenant: saved }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Erro ao sincronizar dados da organização.' },
      { status: 400 }
    );
  }
}
