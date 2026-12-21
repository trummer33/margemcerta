import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { DEMO_CHANNELS } from '@/lib/demo-data';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/server/auth-store';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { BusinessType, TaxRegime } from '@/lib/types';

const VALID_BUSINESS_TYPES = new Set<BusinessType>([
  'delivery',
  'loja_fisica',
  'ecommerce',
  'servicos',
]);

const VALID_TAX_REGIMES = new Set<TaxRegime>([
  'mei',
  'simples_nacional',
  'lucro_presumido',
]);

export async function POST(request: Request) {
  let body: {
    name?: string;
    business_type?: string;
    tax_regime?: string;
    default_tax_rate?: number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Dados inválidos para criar empresa.' },
      { status: 400 }
    );
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  if (name.length < 2) {
    return NextResponse.json(
      { error: 'Informe o nome da empresa (mínimo 2 caracteres).' },
      { status: 400 }
    );
  }

  const businessType: BusinessType = VALID_BUSINESS_TYPES.has(
    body.business_type as BusinessType
  )
    ? (body.business_type as BusinessType)
    : 'delivery';

  const taxRegime: TaxRegime = VALID_TAX_REGIMES.has(
    body.tax_regime as TaxRegime
  )
    ? (body.tax_regime as TaxRegime)
    : 'simples_nacional';

  const defaultTaxRate = Math.min(
    99,
    Math.max(0, Number(body.default_tax_rate) || 0)
  );

  // 1. Try Supabase authenticated user (Bearer token or SSR cookies)
  const supabaseAdmin = createSupabaseAdminClient();
  if (supabaseAdmin) {
    let user = null;
    const authHeader = request.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

    if (bearerToken) {
      const { data } = await supabaseAdmin.auth.getUser(bearerToken);
      user = data.user ?? null;
    }

    if (!user) {
      const supabaseServer = await createSupabaseServerClient();
      if (supabaseServer) {
        const { data } = await supabaseServer.auth.getUser();
        user = data.user ?? null;
      }
    }

    if (user) {
      try {
        const { data: createdOrg, error: orgErr } = await supabaseAdmin
          .from('organizations')
          .insert({
            name,
            business_type: businessType,
            tax_regime: taxRegime,
            default_tax_rate: defaultTaxRate,
            onboarding_completed: true,
          })
          .select('*')
          .single();

        if (orgErr || !createdOrg?.id) {
          return NextResponse.json(
            { error: 'Não foi possível criar a empresa no servidor.' },
            { status: 500 }
          );
        }

        const newOrgId = createdOrg.id as string;

        await supabaseAdmin.from('organization_members').insert({
          organization_id: newOrgId,
          user_id: user.id,
          role: 'owner',
        });

        const { data: channels } = await supabaseAdmin
          .from('sales_channels')
          .insert(
            DEMO_CHANNELS.map((ch) => ({
              organization_id: newOrgId,
              name: ch.name,
              slug: ch.slug,
              commission_rate: ch.commission_rate,
              payment_fee_rate: ch.payment_fee_rate,
              anticipation_fee_rate: ch.anticipation_fee_rate,
              fixed_fee: ch.fixed_fee,
              color: ch.color,
              is_default: ch.is_default,
            }))
          )
          .select('*');

        return NextResponse.json(
          {
            organization: createdOrg,
            channels: channels ?? [],
          },
          { status: 201 }
        );
      } catch {
        return NextResponse.json(
          { error: 'Erro interno ao criar empresa.' },
          { status: 500 }
        );
      }
    }
  }

  // 2. Local session fallback (when running without Supabase)
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const newOrgId = `org_${crypto.randomUUID()}`;
  const organization = {
    id: newOrgId,
    name,
    business_type: businessType,
    tax_regime: taxRegime,
    default_tax_rate: defaultTaxRate,
    include_fixed_cost_allocation: false,
    monthly_sales_estimate: 400,
    onboarding_completed: true,
    plan_tier: 'essencial' as const,
    subscription_status: 'active' as const,
  };
  const channels = DEMO_CHANNELS.map((ch) => ({
    ...ch,
    id: `${newOrgId}-${ch.slug}`,
    organization_id: newOrgId,
  }));

  return NextResponse.json({ organization, channels }, { status: 201 });
}
