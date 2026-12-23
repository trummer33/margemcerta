-- Staging first; no client access to billing orders or activation.
begin;
create table if not exists public.billing_orders (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id),
 plan_tier text not null check(plan_tier in ('essencial','pro','multi_loja')),
 cycle text not null check(cycle in ('monthly','annual')),
 amount_cents integer not null check(amount_cents > 0),
 test_mode boolean not null,
 provider_payment_id text unique,
 paid_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.billing_orders enable row level security;
revoke all on public.billing_orders from public,anon,authenticated;
grant select,insert,update on public.billing_orders to service_role;
create or replace function public.activate_verified_pix(p_order uuid,p_payment text,p_amount_cents integer,p_test boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.billing_orders%rowtype;
begin
 select * into strict o from public.billing_orders where id=p_order for update;
 if o.provider_payment_id is distinct from p_payment or o.amount_cents<>p_amount_cents or o.test_mode<>p_test then
   raise exception 'payment does not match order';
 end if;
 if o.paid_at is not null then return 'already_paid'; end if;
 -- Test payments may be recorded but never grant paid access.
 if not p_test then
   update public.organizations set plan_tier=o.plan_tier,subscription_status='active',
   current_period_end=greatest(now(),case when plan_tier=o.plan_tier then current_period_end else now() end)+case when o.cycle='annual' then interval '1 year' else interval '1 month' end,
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
