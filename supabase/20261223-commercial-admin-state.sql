-- Preserve the original request records. Only service-role calls may read/change admin workflow metadata.
begin;
create table if not exists public.commercial_lead_admin_state (
  lead_id uuid primary key references public.commercial_leads(id) on delete cascade,
  response_status text not null default 'pending' check (response_status in ('pending','responded')),
  responded_at timestamptz,
  archived_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.commercial_lead_admin_state enable row level security;
revoke all on public.commercial_lead_admin_state from public, anon, authenticated, service_role;
grant select on public.commercial_lead_admin_state to service_role;

create or replace view public.commercial_leads_admin with (security_invoker=true) as
select l.id, l.name, l.email, l.whatsapp, l.company_name, l.plan_interest, l.created_at,
       coalesce(s.response_status,'pending') as response_status,
       s.responded_at, s.archived_at, s.updated_at as admin_updated_at
from public.commercial_leads l left join public.commercial_lead_admin_state s on s.lead_id=l.id;
revoke all on public.commercial_leads_admin from public, anon, authenticated, service_role;
grant select on public.commercial_leads_admin to service_role;

create or replace function public.set_commercial_lead_admin_state(p_lead uuid, p_action text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_action is null or p_action not in ('pending','responded','archive','restore') then
    raise exception 'invalid action' using errcode='22023';
  end if;
  if not exists (select 1 from public.commercial_leads where id=p_lead) then return false; end if;
  insert into public.commercial_lead_admin_state as s(lead_id,response_status,responded_at,archived_at)
  values(p_lead,
         case when p_action='responded' then 'responded' else 'pending' end,
         case when p_action='responded' then now() else null end,
         case when p_action='archive' then now() else null end)
  on conflict(lead_id) do update set
    response_status=case when p_action in ('pending','responded') then p_action else s.response_status end,
    responded_at=case when p_action='responded' then coalesce(s.responded_at,now()) when p_action='pending' then null else s.responded_at end,
    archived_at=case when p_action='archive' then coalesce(s.archived_at,now()) when p_action='restore' then null else s.archived_at end,
    updated_at=now();
  return true;
end $$;
revoke all on function public.set_commercial_lead_admin_state(uuid,text) from public, anon, authenticated;
grant execute on function public.set_commercial_lead_admin_state(uuid,text) to service_role;
notify pgrst, 'reload schema';
commit;
