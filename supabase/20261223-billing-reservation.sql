-- Reserve one unpaid, unexpired order per organization, plan, cycle and amount.
-- The organization row serializes reservations even across Vercel instances.
begin;
create or replace function public.reserve_pix_order(
 p_organization uuid,p_plan text,p_cycle text,p_amount_cents integer,p_test boolean,p_new_id uuid
) returns table(id uuid,provider_payment_id text,expires_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare o public.billing_orders%rowtype;
begin
 perform 1 from public.organizations where organizations.id=p_organization for update;
 if not found then raise exception 'organization missing'; end if;
 select b.* into o from public.billing_orders b
 where b.organization_id=p_organization and b.plan_tier=p_plan and b.cycle=p_cycle
 and b.amount_cents=p_amount_cents and b.test_mode=p_test and b.paid_at is null
 and b.created_at > now()-interval '45 minutes'
 order by b.created_at desc limit 1;
 if not found then
  insert into public.billing_orders as b(id,organization_id,plan_tier,cycle,amount_cents,test_mode)
  values(p_new_id,p_organization,p_plan,p_cycle,p_amount_cents,p_test) returning b.* into o;
 end if;
 return query select o.id,o.provider_payment_id,o.created_at+interval '45 minutes';
end $$;
revoke all on function public.reserve_pix_order(uuid,text,text,integer,boolean,uuid) from public,anon,authenticated;
grant execute on function public.reserve_pix_order(uuid,text,text,integer,boolean,uuid) to service_role;
commit;
