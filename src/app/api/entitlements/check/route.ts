import { NextResponse } from 'next/server';
import { getPlanEntitlements } from '@/lib/plans';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

export async function POST(request: Request) {
  let body: {
    action?: 'create_product' | 'import_products' | 'export_report';
    organizationId?: string | null;
    planTier?: string;
    currentProductCount?: number;
    requestedAddition?: number;
    currentExportsUsed?: number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { allowed: false, error: 'Requisição inválida.' },
      { status: 400 }
    );
  }

  const action = body.action;
  if (
    action !== 'create_product' &&
    action !== 'import_products' &&
    action !== 'export_report'
  ) {
    return NextResponse.json(
      { allowed: false, error: 'Ação de verificação desconhecida.' },
      { status: 400 }
    );
  }

  let resolvedTier = body.planTier || 'demo';
  let productCount = Math.max(0, Number(body.currentProductCount) || 0);
  let exportsUsed = Math.max(0, Number(body.currentExportsUsed) || 0);

  // When Supabase is configured and a real org UUID is supplied, verify from database
  const supabase = createSupabaseAdminClient();
  if (
    supabase &&
    body.organizationId &&
    /^[0-9a-f-]{36}$/i.test(body.organizationId) &&
    body.organizationId !== '00000000-0000-0000-0000-000000000001'
  ) {
    try {
      const [orgRes, countRes] = await Promise.all([
        supabase
          .from('organizations')
          .select('plan_tier, exports_used_this_month')
          .eq('id', body.organizationId)
          .maybeSingle(),
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', body.organizationId),
      ]);

      if (orgRes.data?.plan_tier) {
        resolvedTier = orgRes.data.plan_tier;
        exportsUsed = Number(orgRes.data.exports_used_this_month) || exportsUsed;
      }
      if (typeof countRes.count === 'number') {
        productCount = countRes.count;
      }
    } catch {
      // Fallback to client-supplied tier/counts if DB is unreachable
    }
  }

  const limits = getPlanEntitlements(resolvedTier);
  const addition = Math.max(1, Number(body.requestedAddition) || 1);

  if (action === 'create_product' || action === 'import_products') {
    if (
      limits.maxProducts !== null &&
      productCount + addition > limits.maxProducts
    ) {
      return NextResponse.json(
        {
          allowed: false,
          error: `Limite de ${limits.maxProducts} SKUs do plano ${limits.label} atingido. Faça upgrade em /precos para continuar.`,
          limits,
        },
        { status: 403 }
      );
    }
  }

  if (action === 'export_report') {
    if (
      limits.maxExportsPerMonth !== null &&
      exportsUsed >= limits.maxExportsPerMonth
    ) {
      return NextResponse.json(
        {
          allowed: false,
          error: `Limite de ${limits.maxExportsPerMonth} exportações mensais do plano ${limits.label} atingido. Faça upgrade em /precos.`,
          limits,
        },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ allowed: true, limits }, { status: 200 });
}
