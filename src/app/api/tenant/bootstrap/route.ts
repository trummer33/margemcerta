import { NextResponse } from 'next/server';
import { DEMO_CHANNELS } from '@/lib/demo-data';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabaseServer = await createSupabaseServerClient();
  const supabaseAdmin = createSupabaseAdminClient();

  if (!supabaseServer || !supabaseAdmin) {
    return NextResponse.json(
      { error: 'Supabase não configurado no servidor.' },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: userErr,
  } = await supabaseServer.auth.getUser();

  if (userErr || !user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const preferredOrgId = searchParams.get('organizationId')?.trim() || null;

  try {
    const { data: memberships } = await supabaseAdmin
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id);

    let orgIds = (memberships ?? [])
      .map((m) => m.organization_id as string)
      .filter(Boolean);

    // Auto-provisiona organização + canais padrão caso o usuário tenha sido criado sem trigger
    if (orgIds.length === 0) {
      const companyName =
        (user.user_metadata?.company_name as string | undefined)?.trim() ||
        'Minha Empresa';

      const { data: createdOrg, error: createOrgErr } = await supabaseAdmin
        .from('organizations')
        .insert({ name: companyName })
        .select('id')
        .single();

      if (createOrgErr || !createdOrg?.id) {
        return NextResponse.json(
          { error: 'Não foi possível provisionar sua organização.' },
          { status: 500 }
        );
      }

      const newOrgId = createdOrg.id as string;

      await supabaseAdmin.from('organization_members').insert({
        organization_id: newOrgId,
        user_id: user.id,
        role: 'owner',
      });

      await supabaseAdmin.from('sales_channels').insert(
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

    return NextResponse.json(
      {
        activeOrgId,
        organizations: allOrgsRes.data ?? [],
        channels: chRes.data ?? [],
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
