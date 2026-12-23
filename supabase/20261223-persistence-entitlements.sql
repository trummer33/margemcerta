-- Apply in staging before production. RLS remains enabled.
begin;
grant select on public.organizations,public.organization_members,public.products,public.price_adjustments,public.sales_channels,public.fixed_costs,public.channel_reconciliations to authenticated,service_role;
grant insert,update,delete on public.products,public.sales_channels,public.fixed_costs to authenticated;
grant insert on public.price_adjustments,public.channel_reconciliations to authenticated;
grant update(name,business_type,tax_regime,default_tax_rate,onboarding_completed,updated_at,include_fixed_cost_allocation,monthly_sales_estimate) on public.organizations to authenticated;
grant insert on public.organizations,public.organization_members,public.sales_channels to service_role;
alter table public.organizations add column if not exists exports_month date;
-- Normalize usage on the first export of a new month.
create or replace function public.consume_report_export(p_org uuid,p_user uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare o public.organizations%rowtype; lim integer; used integer; month_start date := date_trunc('month',now() at time zone 'America/Sao_Paulo')::date;
begin
 if not exists(select 1 from public.organization_members where organization_id=p_org and user_id=p_user) then raise exception 'not authorized' using errcode='42501'; end if;
 select * into strict o from public.organizations where id=p_org for update;
 lim := case when o.subscription_status <> 'active' or (o.current_period_end is not null and o.current_period_end <= now()) then 5 when o.plan_tier='essencial' then 50 when o.plan_tier in ('pro','multi_loja') then null else 5 end;
 used := case when o.exports_month=month_start then o.exports_used_this_month else 0 end;
 if lim is not null and used>=lim then return -1; end if;
 update public.organizations set exports_month=month_start,exports_used_this_month=used+1 where id=p_org;
 return used+1;
end $$;
revoke all on function public.consume_report_export(uuid,uuid) from public,anon,authenticated;
grant execute on function public.consume_report_export(uuid,uuid) to service_role;
-- A lock serializes concurrent inserts for each tenant, so requests cannot skip the limit.
create or replace function public.enforce_product_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.organizations%rowtype; lim integer;
begin
 if TG_OP='UPDATE' then 
   if new.organization_id is distinct from old.organization_id then raise exception 'cannot move product between organizations'; end if;
   return new;
 end if;
 select * into strict o from public.organizations where id=new.organization_id for update;
 lim := case when o.subscription_status <> 'active' or (o.current_period_end is not null and o.current_period_end <= now()) then 15 when o.plan_tier='essencial' then 50 when o.plan_tier in ('pro','multi_loja') then null else 15 end;
 if lim is not null and (select count(*) from public.products where organization_id=new.organization_id)>=lim then raise exception 'Limite de produtos atingido' using errcode='23514'; end if;
 return new;
end $$;
drop trigger if exists enforce_product_limit on public.products;
create trigger enforce_product_limit before insert or update of organization_id on public.products for each row execute function public.enforce_product_limit();
revoke all on function public.enforce_product_limit() from public,anon,authenticated;
-- Report links should be retrieved through a token-specific server endpoint, never enumerated.
drop policy if exists shared_audits_select_valid_token on public.shared_audits;
revoke select on public.shared_audits from anon,authenticated;
grant select,insert on public.shared_audits to service_role;
commit;
