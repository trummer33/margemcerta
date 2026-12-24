import { NextResponse } from 'next/server';
import { DEMO_CHANNELS } from '@/lib/demo-data';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Organization } from '@/lib/types';

export async function GET(request: Request) {
  const supabaseAdmin = createSupabaseAdminClient();

  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Supabase não configurado no servidor.' },
      { status: 503 }
    );
  }

  let user = null;

  // 1. Try Bearer token from Authorization header (works even if SSR cookies are stale)
  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  if (bearerToken) {
    const { data } = await supabaseAdmin.auth.getUser(bearerToken);
    user = data.user ?? null;
  }

  // 2. Fallback to SSR cookies
  if (!user) {
    const supabaseServer = await createSupabaseServerClient();
    if (supabaseServer) {
      const { data } = await supabaseServer.auth.getUser();
      user = data.user ?? null;
    }
  }

  if (!user || user.is_anonymous) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const preferredOrgId = searchParams.get('organizationId')?.trim() || null;

  try {
    const { data: memberships, error: membershipError } = await supabaseAdmin
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id);

    if (membershipError) throw membershipError;
    let orgIds = (memberships ?? [])
      .map((m) => m.organization_id as string)
      .filter(Boolean);

    // Auto-provisiona organização + canais padrão caso o usuário tenha sido criado sem trigger
    if (orgIds.length === 0) {
      const companyName =
        (user.user_metadata?.company_name as string | undefined)?.trim() ||
        'Minha Empresa';

      const { data: createdOrgData, error: createOrgErr } = await supabaseAdmin
        .rpc('create_owned_organization', {
          p_user: user.id, p_name: companyName, p_business_type: 'delivery',
          p_tax_regime: 'simples_nacional', p_tax_rate: 6, p_initial: true,
        }).single();
      const createdOrg = createdOrgData as Organization | null;

      if (createOrgErr || !createdOrg?.id) {
        return NextResponse.json(
          { error: 'Não foi possível provisionar sua organização.' },
          { status: 500 }
        );
      }

      const newOrgId = createdOrg.id as string;

      await supabaseAdmin.from('sales_channels').upsert(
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
        })), { onConflict: 'organization_id,slug', ignoreDuplicates: true }
      );

      orgIds = [newOrgId];
    }

    const activeOrgId =
      preferredOrgId && orgIds.includes(preferredOrgId)
        ? preferredOrgId
        : orgIds[0];

    const [allOrgsRes, chRes, fcRes, prodRes, adjRes, recRes] =
      await Promise.all([
        supabaseAdmin.from('organizations').select('*').in('id', orgIds),
        supabaseAdmin
          .from('sales_channels')
          .select('*')
          .eq('organization_id', activeOrgId)
          .order('created_at', { ascending: true }),
        supabaseAdmin
          .from('fixed_costs')
          .select('*')
          .eq('organization_id', activeOrgId)
          .order('created_at', { ascending: true }),
        supabaseAdmin
          .from('products')
          .select('*')
          .eq('organization_id', activeOrgId)
          .order('created_at', { ascending: false }),
        supabaseAdmin
          .from('price_adjustments')
          .select('*')
          .eq('organization_id', activeOrgId)
          .order('created_at', { ascending: false })
          .limit(50),
        supabaseAdmin
          .from('channel_reconciliations')
          .select('*')
          .eq('organization_id', activeOrgId)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

    const readError = [allOrgsRes,chRes,fcRes,prodRes,adjRes,recRes].find(r => r.error)?.error;
    if (readError) throw readError;
    // Sincroniza novos canais padrão (Amazon, Magalu, Shein, Rappi, 99Food, Nuvemshop) em contas antigas
    let channelsData = chRes.data ?? [];
    const existingSlugs = new Set(
      channelsData.map((c) => String(c.slug || '').toLowerCase())
    );
    const missingDefaults = DEMO_CHANNELS.filter(
      (ch) => !existingSlugs.has(ch.slug.toLowerCase())
    );
    if (missingDefaults.length > 0) {
      const { data: inserted } = await supabaseAdmin
        .from('sales_channels')
        .insert(
          missingDefaults.map((ch) => ({
            organization_id: activeOrgId,
            name: ch.name,
            slug: ch.slug,
            commission_rate: ch.commission_rate,
            payment_fee_rate: ch.payment_fee_rate,
            anticipation_fee_rate: ch.anticipation_fee_rate,
            fixed_fee: ch.fixed_fee,
            color: ch.color,
            is_default: false,
          }))
        )
        .select('*');
      if (inserted && inserted.length > 0) {
        channelsData = [...channelsData, ...inserted];
      }
    }

    return NextResponse.json(
      {
        activeOrgId,
        organizations: allOrgsRes.data ?? [],
        channels: channelsData,
        fixedCosts: fcRes.data ?? [],
        products: prodRes.data ?? [],
        priceAdjustments: adjRes.data ?? [],
        reconciliations: recRes.data ?? [],
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Erro ao carregar dados da organização.' },
      { status: 500 }
    );
  }
}
