-- Public links remain readable by bearer token through the application's GET endpoint.
-- Creation is service-only, quota enforced atomically per organization.
begin;
create index if not exists idx_shared_audits_org_created on public.shared_audits(organization_id,created_at desc);
revoke all on public.shared_audits from public,anon,authenticated;
grant select,insert on public.shared_audits to service_role;
drop policy if exists shared_audits_insert_org on public.shared_audits;
drop policy if exists shared_audits_select_valid_token on public.shared_audits;
create or replace function public.create_verified_audit_link(p_org uuid,p_user uuid,p_token text,p_payload jsonb,p_expires timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.organization_members where organization_id=p_org and user_id=p_user) then
    raise exception 'not authorized' using errcode='42501';
  end if;
  if p_token is null or p_payload is null or p_expires is null or p_token !~ '^[A-Za-z0-9_-]{24}$' or octet_length(p_payload::text)>262144
     or p_expires <= now() or p_expires > now()+interval '168 hours' then
    raise exception 'invalid audit link' using errcode='22023';
  end if;
  perform 1 from public.organizations where id=p_org for update;
  if not found then raise exception 'organization missing'; end if;
  if (select count(*) from public.shared_audits where organization_id=p_org and created_at>now()-interval '10 minutes')>=15 then return false; end if;
  insert into public.shared_audits(token,organization_id,payload,expires_at) values(p_token,p_org,p_payload,p_expires);
  return true;
end $$;
revoke all on function public.create_verified_audit_link(uuid,uuid,text,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.create_verified_audit_link(uuid,uuid,text,jsonb,timestamptz) to service_role;
notify pgrst,'reload schema';
commit;
