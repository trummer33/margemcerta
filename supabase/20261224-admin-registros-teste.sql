-- Marcação administrativa reversível. Não altera cobranças, assinaturas ou registros contábeis.
begin;
alter table public.organizations add column if not exists admin_test_record boolean not null default false;
alter table public.billing_orders add column if not exists admin_test_record boolean not null default false;
create or replace function public.protect_admin_test_record()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated','anon') then
    if TG_OP = 'INSERT' then new.admin_test_record := false;
    else new.admin_test_record := old.admin_test_record; end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_admin_test_record on public.organizations;
create trigger protect_admin_test_record before insert or update on public.organizations
  for each row execute function public.protect_admin_test_record();
revoke all on function public.protect_admin_test_record() from public,anon,authenticated;
commit;
