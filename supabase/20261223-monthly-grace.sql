-- Monthly renewal tolerance. Existing rows keep their confirmed cycle; no new payments or grants are created.
begin;
alter table public.organizations add column if not exists billing_cycle text check(billing_cycle in ('monthly','annual'));
revoke update(billing_cycle) on public.organizations from public,anon,authenticated;
grant update(billing_cycle) on public.organizations to service_role;
update public.organizations org set billing_cycle=latest.cycle
from (select distinct on (organization_id) organization_id,plan_tier,cycle
      from public.billing_orders where paid_at is not null and test_mode=false order by organization_id,paid_at desc,created_at desc,id desc) latest
where org.id=latest.organization_id and org.billing_cycle is null and org.plan_tier=latest.plan_tier and org.internal_license=false;
create or replace function public.subscription_has_access(p_status text,p_end timestamptz,p_cycle text)
returns boolean language sql stable set search_path='' as $$
 select coalesce(p_status='active' and (p_end is null or p_end + case when p_cycle='monthly' then interval '120 hours' else interval '0 hours' end > now()),false);
$$;
revoke all on function public.subscription_has_access(text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.subscription_has_access(text,timestamptz,text) to service_role;
create or replace function public.consume_report_export(p_org uuid,p_user uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare o public.organizations%rowtype; lim integer; used integer; month_start date := date_trunc('month',now() at time zone 'America/Sao_Paulo')::date;
begin
 if not exists(select 1 from public.organization_members where organization_id=p_org and user_id=p_user) then raise exception 'not authorized' using errcode='42501'; end if;
 select * into strict o from public.organizations where id=p_org for update;
 lim := case when not public.subscription_has_access(o.subscription_status::text,o.current_period_end,o.billing_cycle) then 5 when o.plan_tier='essencial' then 50 when o.plan_tier in ('pro','multi_loja') then null else 5 end;
 used := case when o.exports_month=month_start then o.exports_used_this_month else 0 end;
 if lim is not null and used>=lim then return -1; end if;
 update public.organizations set exports_month=month_start,exports_used_this_month=used+1 where id=p_org;
 return used+1;
end $$;
revoke all on function public.consume_report_export(uuid,uuid) from public,anon,authenticated;
grant execute on function public.consume_report_export(uuid,uuid) to service_role;
create or replace function public.enforce_product_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.organizations%rowtype; lim integer;
begin
 if TG_OP='UPDATE' then
   if new.organization_id is distinct from old.organization_id then raise exception 'cannot move product between organizations'; end if;
   return new;
 end if;
 select * into strict o from public.organizations where id=new.organization_id for update;
 lim := case when not public.subscription_has_access(o.subscription_status::text,o.current_period_end,o.billing_cycle) then 15 when o.plan_tier='essencial' then 50 when o.plan_tier in ('pro','multi_loja') then null else 15 end;
 if lim is not null and (select count(*) from public.products where organization_id=new.organization_id)>=lim then raise exception 'Limite de produtos atingido' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function public.enforce_product_limit() from public,anon,authenticated;
create or replace function public.activate_verified_pix(p_order uuid,p_payment text,p_amount_cents integer,p_test boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.billing_orders%rowtype;
begin
 select * into strict o from public.billing_orders where id=p_order for update;
 if o.provider_payment_id is distinct from p_payment or o.amount_cents<>p_amount_cents or o.test_mode<>p_test then raise exception 'payment does not match order'; end if;
 if o.paid_at is not null then return 'already_paid'; end if;
 if not p_test then
   update public.organizations set plan_tier=o.plan_tier,subscription_status='active',billing_cycle=o.cycle,
   current_period_end=(case when plan_tier=o.plan_tier and current_period_end is not null and public.subscription_has_access(subscription_status::text,current_period_end,billing_cycle) then current_period_end else now() end)+case when o.cycle='annual' then interval '1 year' else interval '1 month' end,
   updated_at=now() where id=o.organization_id;
   if not found then raise exception 'organization missing'; end if;
 end if;
 update public.billing_orders set paid_at=now() where id=p_order;
 insert into public.billing_webhook_events(event_id,event_type,organization_id) values ('mercadopago:'||p_payment,'mercadopago.payment.approved',o.organization_id);
 return 'paid';
end $$;
revoke all on function public.activate_verified_pix(uuid,text,integer,boolean) from public,anon,authenticated;
grant execute on function public.activate_verified_pix(uuid,text,integer,boolean) to service_role;
commit;
