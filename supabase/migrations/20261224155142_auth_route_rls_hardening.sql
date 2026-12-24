-- Run after the existing security-hardening and billing migrations.
create schema if not exists margem_auth_private;
revoke all on schema margem_auth_private from public, anon, authenticated;
grant usage on schema margem_auth_private to authenticated;

-- PostgreSQL preserves the existing dependency OIDs for RLS policies and signup trigger.
alter function public.user_organization_ids() set schema margem_auth_private;
alter function public.handle_new_user_organization() set schema margem_auth_private;
create or replace function margem_auth_private.user_organization_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select m.organization_id from public.organization_members m
  where m.user_id = (select auth.uid()) and (select auth.uid()) is not null
  and coalesce((select auth.jwt())->>'is_anonymous', 'false') <> 'true';
$$;
alter function margem_auth_private.handle_new_user_organization() set search_path = '';
revoke all on function margem_auth_private.user_organization_ids() from public, anon, authenticated;
grant execute on function margem_auth_private.user_organization_ids() to authenticated;
revoke all on function margem_auth_private.handle_new_user_organization() from public, anon, authenticated;

alter policy organizations_select_member on public.organizations to authenticated;
alter policy organizations_update_member on public.organizations to authenticated;
alter policy org_members_select_own on public.organization_members to authenticated;
alter policy sales_channels_select_org on public.sales_channels to authenticated;
alter policy sales_channels_insert_org on public.sales_channels to authenticated;
alter policy sales_channels_update_org on public.sales_channels to authenticated;
alter policy sales_channels_delete_org on public.sales_channels to authenticated;
alter policy fixed_costs_select_org on public.fixed_costs to authenticated;
alter policy fixed_costs_insert_org on public.fixed_costs to authenticated;
alter policy fixed_costs_update_org on public.fixed_costs to authenticated;
alter policy fixed_costs_delete_org on public.fixed_costs to authenticated;
alter policy products_select_org on public.products to authenticated;
alter policy products_insert_org on public.products to authenticated;
alter policy products_update_org on public.products to authenticated;
alter policy products_delete_org on public.products to authenticated;
alter policy price_adjustments_select_org on public.price_adjustments to authenticated;
alter policy price_adjustments_insert_org on public.price_adjustments to authenticated;
alter policy commercial_leads_select_org on public.commercial_leads to authenticated;
alter policy channel_reconciliations_select_org on public.channel_reconciliations to authenticated;
alter policy channel_reconciliations_insert_org on public.channel_reconciliations to authenticated;
drop policy if exists commercial_leads_insert_any on public.commercial_leads;
revoke truncate, trigger, references on all tables in schema public from public, anon, authenticated;
