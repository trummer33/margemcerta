-- ============================================================================
-- MargemCerta — Schema PostgreSQL Multi-Tenant (Supabase + RLS Idempotente)
-- ============================================================================
-- Execute este script no SQL Editor do Supabase.
-- Todas as tabelas são isoladas por organization_id via Row Level Security.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Organizações (Tenants)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Minha Empresa',
  business_type text not null default 'delivery'
    check (business_type in ('delivery', 'loja_fisica', 'ecommerce')),
  tax_regime text not null default 'simples_nacional'
    check (tax_regime in ('mei', 'simples_nacional', 'lucro_presumido')),
  default_tax_rate numeric(6,2) not null default 6.00
    check (default_tax_rate >= 0 and default_tax_rate < 100),
  include_fixed_cost_allocation boolean not null default false,
  monthly_sales_estimate integer not null default 500
    check (monthly_sales_estimate > 0),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Membros da Organização (Vincula auth.users -> organizations)
create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

-- 3. Canais de Venda (Presets editáveis por organização)
create table if not exists public.sales_channels (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  slug text not null,
  commission_rate numeric(6,2) not null default 0 check (commission_rate >= 0 and commission_rate < 100),
  payment_fee_rate numeric(6,2) not null default 0 check (payment_fee_rate >= 0 and payment_fee_rate < 100),
  anticipation_fee_rate numeric(6,2) not null default 0 check (anticipation_fee_rate >= 0 and anticipation_fee_rate < 100),
  fixed_fee numeric(10,2) not null default 0 check (fixed_fee >= 0),
  color text not null default '#10B981',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, slug)
);

-- 4. Custos Fixos Mensais
create table if not exists public.fixed_costs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  category text not null default 'Operacional',
  monthly_amount numeric(12,2) not null default 0 check (monthly_amount >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Produtos & Fichas Técnicas
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  sku text default '',
  category text not null default 'Geral',
  cmv numeric(12,2) not null default 0 check (cmv >= 0),
  packaging_cost numeric(12,2) not null default 0 check (packaging_cost >= 0),
  labor_cost numeric(12,2) not null default 0 check (labor_cost >= 0),
  semijewelry_cost jsonb check (semijewelry_cost is null or jsonb_typeof(semijewelry_cost) = 'object'),
  niche_cost jsonb check (niche_cost is null or (semijewelry_cost is null and jsonb_typeof(niche_cost) = 'object' and coalesce(niche_cost->>'kind' in ('perfumaria','confeccao'), false))),
  paid_traffic_cost numeric(14,4) not null default 0 check (paid_traffic_cost >= 0),
  channel_id uuid references public.sales_channels(id) on delete set null,
  channel_name text not null default 'Balcão / WhatsApp',
  commission_rate numeric(6,2) not null default 0 check (commission_rate >= 0 and commission_rate < 100),
  payment_fee_rate numeric(6,2) not null default 3.50 check (payment_fee_rate >= 0 and payment_fee_rate < 100),
  anticipation_fee_rate numeric(6,2) not null default 0 check (anticipation_fee_rate >= 0 and anticipation_fee_rate < 100),
  fixed_fee numeric(10,2) not null default 0 check (fixed_fee >= 0),
  tax_rate numeric(6,2) not null default 6.00 check (tax_rate >= 0 and tax_rate < 100),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  desired_margin numeric(6,2) not null default 25.00 check (desired_margin >= 0 and desired_margin < 100),
  monthly_units_sold integer not null default 0 check (monthly_units_sold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices para performance em consultas multi-tenant
create index if not exists idx_org_members_user on public.organization_members(user_id);
create index if not exists idx_org_members_org on public.organization_members(organization_id);
create index if not exists idx_sales_channels_org on public.sales_channels(organization_id);
create index if not exists idx_fixed_costs_org on public.fixed_costs(organization_id);
create index if not exists idx_products_org on public.products(organization_id);

-- ============================================================================
-- Função Auxiliar de Segurança (evita recursão infinita em RLS)
-- ============================================================================
create or replace function public.user_organization_ids()
returns setof uuid
language sql
security definer
stable
set search_path = public
as $$
  select organization_id
  from public.organization_members
  where user_id = auth.uid();
$$;

-- ============================================================================
-- Ativar Row Level Security (RLS)
-- ============================================================================
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.sales_channels enable row level security;
alter table public.fixed_costs enable row level security;
alter table public.products enable row level security;

-- ============================================================================
-- Políticas RLS Idempotentes
-- ============================================================================

-- organizations
drop policy if exists "organizations_select_member" on public.organizations;
create policy "organizations_select_member"
  on public.organizations for select
  using (id in (select public.user_organization_ids()));

drop policy if exists "organizations_update_member" on public.organizations;
create policy "organizations_update_member"
  on public.organizations for update
  using (id in (select public.user_organization_ids()))
  with check (id in (select public.user_organization_ids()));

drop policy if exists "organizations_insert_authenticated" on public.organizations;
create policy "organizations_insert_authenticated"
  on public.organizations for insert
  to authenticated
  with check (true);

-- organization_members
drop policy if exists "org_members_select_own" on public.organization_members;
create policy "org_members_select_own"
  on public.organization_members for select
  to authenticated
  using (user_id = auth.uid() or organization_id in (select public.user_organization_ids()));

drop policy if exists "org_members_insert_self" on public.organization_members;
create policy "org_members_insert_self"
  on public.organization_members for insert
  to authenticated
  with check (user_id = auth.uid());

-- sales_channels
drop policy if exists "sales_channels_select_org" on public.sales_channels;
create policy "sales_channels_select_org"
  on public.sales_channels for select
  using (organization_id in (select public.user_organization_ids()));

drop policy if exists "sales_channels_insert_org" on public.sales_channels;
create policy "sales_channels_insert_org"
  on public.sales_channels for insert
  with check (organization_id in (select public.user_organization_ids()));

drop policy if exists "sales_channels_update_org" on public.sales_channels;
create policy "sales_channels_update_org"
  on public.sales_channels for update
  using (organization_id in (select public.user_organization_ids()))
  with check (organization_id in (select public.user_organization_ids()));

drop policy if exists "sales_channels_delete_org" on public.sales_channels;
create policy "sales_channels_delete_org"
  on public.sales_channels for delete
  using (organization_id in (select public.user_organization_ids()));

-- fixed_costs
drop policy if exists "fixed_costs_select_org" on public.fixed_costs;
create policy "fixed_costs_select_org"
  on public.fixed_costs for select
  using (organization_id in (select public.user_organization_ids()));

drop policy if exists "fixed_costs_insert_org" on public.fixed_costs;
create policy "fixed_costs_insert_org"
  on public.fixed_costs for insert
  with check (organization_id in (select public.user_organization_ids()));

drop policy if exists "fixed_costs_update_org" on public.fixed_costs;
create policy "fixed_costs_update_org"
  on public.fixed_costs for update
  using (organization_id in (select public.user_organization_ids()))
  with check (organization_id in (select public.user_organization_ids()));

drop policy if exists "fixed_costs_delete_org" on public.fixed_costs;
create policy "fixed_costs_delete_org"
  on public.fixed_costs for delete
  using (organization_id in (select public.user_organization_ids()));

-- products
drop policy if exists "products_select_org" on public.products;
create policy "products_select_org"
  on public.products for select
  using (organization_id in (select public.user_organization_ids()));

drop policy if exists "products_insert_org" on public.products;
create policy "products_insert_org"
  on public.products for insert
  with check (organization_id in (select public.user_organization_ids()));

drop policy if exists "products_update_org" on public.products;
create policy "products_update_org"
  on public.products for update
  using (organization_id in (select public.user_organization_ids()))
  with check (organization_id in (select public.user_organization_ids()));

drop policy if exists "products_delete_org" on public.products;
create policy "products_delete_org"
  on public.products for delete
  using (organization_id in (select public.user_organization_ids()));

-- ============================================================================
-- Provisionamento Automático ao Criar Conta (Auth Trigger)
-- ============================================================================
create or replace function public.handle_new_user_organization()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
begin
  insert into public.organizations (name)
  values (coalesce(new.raw_user_meta_data->>'company_name', 'Minha Empresa'))
  returning id into new_org_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_org_id, new.id, 'owner');

  -- Canais padrão brasileiros
  insert into public.sales_channels (
    organization_id, name, slug, commission_rate, payment_fee_rate, anticipation_fee_rate, fixed_fee, color, is_default
  ) values
    (new_org_id, 'Balcão / WhatsApp', 'balcao', 0, 3.50, 0, 0, '#10B981', true),
    (new_org_id, 'iFood Básico', 'ifood-basico', 12.00, 3.20, 0, 0, '#EF4444', false),
    (new_org_id, 'iFood Entrega', 'ifood-entrega', 23.00, 3.20, 0, 0, '#DC2626', false),
    (new_org_id, 'Mercado Livre Clássico', 'ml-classico', 12.00, 0, 0, 6.00, '#F59E0B', false),
    (new_org_id, 'Mercado Livre Premium', 'ml-premium', 17.50, 0, 0, 6.00, '#D97706', false),
    (new_org_id, 'Shopee Padrão', 'shopee', 20.00, 0, 0, 4.50, '#F97316', false),
    (new_org_id, 'Amazon Brasil', 'amazon', 15.00, 0, 0, 5.50, '#FF9900', false),
    (new_org_id, 'Magalu Marketplace', 'magalu', 16.00, 0, 0, 5.00, '#0086FF', false),
    (new_org_id, 'Shein Marketplace', 'shein', 18.00, 0, 0, 0, '#18181B', false),
    (new_org_id, 'Rappi', 'rappi', 21.00, 3.50, 0, 0, '#FF441F', false),
    (new_org_id, '99Food', '99food', 10.90, 3.20, 0, 0, '#FACC15', false),
    (new_org_id, 'Nuvemshop / Loja Própria', 'nuvemshop', 0, 3.99, 0, 0, '#2C3357', false);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_org on auth.users;
create trigger on_auth_user_created_org
  after insert on auth.users
  for each row execute function public.handle_new_user_organization();

-- ============================================================================
-- 6. Histórico de Reajustes de Preço (Auditoria por organização)
-- ============================================================================
create table if not exists public.price_adjustments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  previous_price numeric(12,2) not null check (previous_price >= 0),
  new_price numeric(12,2) not null check (new_price >= 0),
  reason text not null default 'Reajuste em lote',
  created_at timestamptz not null default now()
);

create index if not exists idx_price_adjustments_org
  on public.price_adjustments(organization_id, created_at desc);

alter table public.price_adjustments enable row level security;

drop policy if exists "price_adjustments_select_org" on public.price_adjustments;
create policy "price_adjustments_select_org"
  on public.price_adjustments for select
  using (organization_id in (select public.user_organization_ids()));

drop policy if exists "price_adjustments_insert_org" on public.price_adjustments;
create policy "price_adjustments_insert_org"
  on public.price_adjustments for insert
  with check (organization_id in (select public.user_organization_ids()));

-- ============================================================================
-- 7. Captura de Leads Comerciais (Upgrade / Contato B2B)
-- ============================================================================
create table if not exists public.commercial_leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  name text not null,
  email text not null,
  whatsapp text not null default '',
  company_name text not null default '',
  plan_interest text not null default 'pro'
    check (plan_interest in ('essencial', 'pro', 'multi_loja')),
  created_at timestamptz not null default now()
);

alter table public.commercial_leads enable row level security;

drop policy if exists "commercial_leads_insert_any" on public.commercial_leads;
create policy "commercial_leads_insert_any"
  on public.commercial_leads for insert
  to authenticated, anon
  with check (true);

drop policy if exists "commercial_leads_select_org" on public.commercial_leads;
create policy "commercial_leads_select_org"
  on public.commercial_leads for select
  using (organization_id in (select public.user_organization_ids()));

-- ============================================================================
-- 8. Assinaturas, Webhook Idempotente, Auditorias Partilháveis e Reconciliação
-- ============================================================================
alter table public.organizations
  add column if not exists plan_tier text not null default 'essencial'
    check (plan_tier in ('demo', 'essencial', 'pro', 'multi_loja')),
  add column if not exists subscription_status text not null default 'inactive'
    check (subscription_status in ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists current_period_end timestamptz,
  add column if not exists exports_used_this_month integer not null default 0;

create table if not exists public.billing_webhook_events (
  event_id text primary key,
  event_type text not null,
  organization_id uuid references public.organizations(id) on delete set null,
  processed_at timestamptz not null default now()
);

alter table public.billing_webhook_events enable row level security;

create table if not exists public.shared_audits (
  token text primary key,
  organization_id uuid references public.organizations(id) on delete cascade,
  payload jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_shared_audits_expires on public.shared_audits(expires_at);

alter table public.shared_audits enable row level security;

drop policy if exists "shared_audits_select_valid_token" on public.shared_audits;
create policy "shared_audits_select_valid_token"
  on public.shared_audits for select
  to anon, authenticated
  using (expires_at > now());

drop policy if exists "shared_audits_insert_org" on public.shared_audits;
create policy "shared_audits_insert_org"
  on public.shared_audits for insert
  with check (
    organization_id is null
    or organization_id in (select public.user_organization_ids())
  );

create table if not exists public.channel_reconciliations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  preset_id text not null check (preset_id in ('ifood', 'mercado_livre', 'shopee')),
  channel_name text not null,
  expected_rate_pct numeric(6,2) not null,
  effective_rate_pct numeric(6,2) not null,
  divergence_pct numeric(6,2) not null,
  monthly_impact_brl numeric(12,2) not null default 0,
  rows_analyzed integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.channel_reconciliations enable row level security;

drop policy if exists "channel_reconciliations_select_org" on public.channel_reconciliations;
create policy "channel_reconciliations_select_org"
  on public.channel_reconciliations for select
  using (organization_id in (select public.user_organization_ids()));

drop policy if exists "channel_reconciliations_insert_org" on public.channel_reconciliations;
create policy "channel_reconciliations_insert_org"
  on public.channel_reconciliations for insert
  with check (organization_id in (select public.user_organization_ids()));

-- ============================================================================
-- MargemCerta — Endurecimento de segurança (idempotente)
-- Execute no SQL Editor do Supabase depois do schema.sql.
-- ============================================================================

-- 1. Ninguém cria empresa ou vínculo de membro pelo navegador.
--    O cadastro usa o trigger handle_new_user_organization (security definer),
--    que não depende destas políticas. Antes, qualquer usuário logado podia se
--    inserir como membro de QUALQUER empresa (bastava saber o id).
drop policy if exists "org_members_insert_self" on public.organization_members;
drop policy if exists "organizations_insert_authenticated" on public.organizations;

-- 2. Campos de cobrança só mudam pelo servidor (service_role / webhooks).
--    Usuários logados continuam podendo editar nome, regime, alíquota etc.
create or replace function public.protect_organization_billing_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.plan_tier := old.plan_tier;
    new.subscription_status := old.subscription_status;
    new.stripe_customer_id := old.stripe_customer_id;
    new.stripe_subscription_id := old.stripe_subscription_id;
    new.current_period_end := old.current_period_end;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_organization_billing_fields on public.organizations;
create trigger protect_organization_billing_fields
  before update on public.organizations
  for each row execute function public.protect_organization_billing_fields();
