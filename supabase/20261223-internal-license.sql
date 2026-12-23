-- Internal owner license, independent of paid orders and protected from client changes.
begin;
alter table public.organizations add column if not exists internal_license boolean not null default false;
revoke update(internal_license) on public.organizations from public,anon,authenticated;
grant update(internal_license,plan_tier,subscription_status,current_period_end) on public.organizations to service_role;
create or replace function public.preserve_internal_license()
returns trigger language plpgsql set search_path='' as $$
begin
 if new.internal_license then
  new.plan_tier:='multi_loja';
  new.subscription_status:='active';
  new.current_period_end:=null;
 end if;
 return new;
end $$;
drop trigger if exists preserve_internal_license on public.organizations;
create trigger preserve_internal_license before insert or update of internal_license,plan_tier,subscription_status,current_period_end on public.organizations for each row execute function public.preserve_internal_license();
revoke all on function public.preserve_internal_license() from public,anon,authenticated;
commit;
