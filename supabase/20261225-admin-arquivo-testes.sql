-- Arquiva apenas a apresentação administrativa de empresas de teste. Não remove
-- organizações, usuários, produtos, pagamentos ou licenças.
begin;
alter table public.organizations add column if not exists admin_test_archived_at timestamptz;
create or replace function public.protect_admin_test_archived_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op = 'INSERT' then new.admin_test_archived_at := null;
    else new.admin_test_archived_at := old.admin_test_archived_at; end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_admin_test_archived_at on public.organizations;
create trigger protect_admin_test_archived_at before insert or update on public.organizations
for each row execute function public.protect_admin_test_archived_at();
revoke all on function public.protect_admin_test_archived_at() from public, anon, authenticated;

create table if not exists public.admin_test_organization_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  admin_id uuid not null,
  action text not null check (action in ('mark','unmark','archive','restore')),
  created_at timestamptz not null default now()
);
alter table public.admin_test_organization_events enable row level security;
revoke all on public.admin_test_organization_events from public, anon, authenticated, service_role;
grant insert, select on public.admin_test_organization_events to service_role;

create or replace function public.set_admin_test_organization_archive(p_org uuid, p_admin uuid, p_action text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_org public.organizations%rowtype;
begin
  if current_user <> 'service_role' or p_org is null or p_admin is null or p_action is null or p_action not in ('mark','unmark','archive','restore') then
    return false;
  end if;
  select * into v_org from public.organizations where id=p_org for update;
  if not found or v_org.internal_license is not false then return false; end if;
  if p_action<>'mark' and v_org.admin_test_record is not true then return false; end if;
  if p_action='unmark' and v_org.admin_test_archived_at is not null then return false; end if;
  if p_action in ('mark','archive') and (
    v_org.subscription_status not in ('inactive','canceled','trialing')
    or exists(select 1 from public.billing_orders where organization_id=p_org)
  ) then return false; end if;
  if p_action='mark' and v_org.admin_test_record is true then return true; end if;
  if (p_action='archive' and v_org.admin_test_archived_at is not null) or (p_action='restore' and v_org.admin_test_archived_at is null) then return true; end if;
  update public.organizations set
    admin_test_record=case when p_action='mark' then true when p_action='unmark' then false else admin_test_record end,
    admin_test_archived_at=case when p_action='archive' then now() when p_action='restore' then null else admin_test_archived_at end
    where id=p_org and internal_license is false and (p_action='mark' or admin_test_record is true);
  if not found then return false; end if;
  insert into public.admin_test_organization_events(organization_id,admin_id,action) values(p_org,p_admin,p_action);
  return true;
end $$;
revoke all on function public.set_admin_test_organization_archive(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_admin_test_organization_archive(uuid,uuid,text) to service_role;
notify pgrst, 'reload schema';
commit;
