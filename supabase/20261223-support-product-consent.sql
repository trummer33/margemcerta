-- Optional customer-authorized support catalog; never grants browser table privileges.
begin;
create table if not exists public.support_product_consents (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  granted_by uuid not null,
  granted_to uuid not null,
  granted_at timestamptz not null,
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create table if not exists public.support_product_access_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null,
  admin_user_id uuid not null,
  consent_granted_by uuid not null,
  consent_granted_at timestamptz not null,
  accessed_at timestamptz not null default now(),
  returned_count integer not null check(returned_count between 0 and 30)
);
alter table public.support_product_consents enable row level security;
alter table public.support_product_access_log enable row level security;
revoke all on public.support_product_consents,public.support_product_access_log from public,anon,authenticated,service_role;
grant select on public.support_product_consents to service_role;

create or replace function public.set_support_product_consent(p_org uuid,p_user uuid,p_admin uuid,p_action text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare expiry timestamptz;
begin
  if p_action is null or p_action not in ('grant','revoke') then raise exception 'invalid action' using errcode='22023'; end if;
  if not exists(select 1 from public.organization_members where organization_id=p_org and user_id=p_user and role='owner') then
    raise exception 'not authorized' using errcode='42501';
  end if;
  if p_action='revoke' then
    update public.support_product_consents set revoked_at=coalesce(revoked_at,now()) where organization_id=p_org;
    return null;
  end if;
  if p_admin is null then raise exception 'support unavailable' using errcode='22023'; end if;
  expiry:=now()+interval '24 hours';
  insert into public.support_product_consents(organization_id,granted_by,granted_to,granted_at,expires_at,revoked_at)
  values(p_org,p_user,p_admin,now(),expiry,null)
  on conflict(organization_id) do update set granted_by=p_user,granted_to=p_admin,granted_at=now(),expires_at=expiry,revoked_at=null;
  return expiry;
end $$;

create or replace function public.list_support_product_organizations(p_admin uuid,p_query text,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare total integer; items jsonb;
begin
  if p_admin is null or p_query is null or length(p_query)>100 or p_offset is null or p_offset<0 or p_offset>30000 then raise exception 'invalid filter' using errcode='22023'; end if;
  select count(*) into total from public.support_product_consents c join public.organizations o on o.id=c.organization_id
  where c.granted_to=p_admin and c.revoked_at is null and c.expires_at>now()
  and exists(select 1 from public.organization_members m where m.organization_id=c.organization_id and m.user_id=c.granted_by and m.role='owner')
  and position(lower(p_query) in lower(o.name))>0;
  select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into items from (
    select o.id,o.name,c.expires_at
    from public.support_product_consents c join public.organizations o on o.id=c.organization_id
    where c.granted_to=p_admin and c.revoked_at is null and c.expires_at>now()
    and exists(select 1 from public.organization_members m where m.organization_id=c.organization_id and m.user_id=c.granted_by and m.role='owner')
    and position(lower(p_query) in lower(o.name))>0
    order by o.name,o.id limit 30 offset p_offset
  ) r;
  return jsonb_build_object('total',total,'items',items);
end $$;

create or replace function public.read_support_product_catalog(p_admin uuid,p_org uuid,p_query text,p_offset integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare consent public.support_product_consents%rowtype; total integer; items jsonb; company text;
begin
  if p_admin is null or p_org is null or p_query is null or length(p_query)>100 or p_offset is null or p_offset<0 or p_offset>30000 then raise exception 'invalid filter' using errcode='22023'; end if;
  -- Revalidate and lock consent before reading any catalog rows. Revocation waits only
  -- for a currently authorized read to finish; later requests fail closed.
  select * into consent from public.support_product_consents
  where organization_id=p_org and granted_to=p_admin and revoked_at is null and expires_at>now()
  for share;
  if not found or not exists(select 1 from public.organization_members m where m.organization_id=p_org and m.user_id=consent.granted_by and m.role='owner') then
    raise exception 'consent required' using errcode='42501';
  end if;
  select name into company from public.organizations where id=p_org;
  select count(*) into total from public.products where organization_id=p_org and position(lower(p_query) in lower(name))>0;
  select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into items from (
    select name,category,selling_price from public.products where organization_id=p_org and position(lower(p_query) in lower(name))>0
    order by name,id limit 30 offset p_offset
  ) r;
  insert into public.support_product_access_log(organization_id,admin_user_id,consent_granted_by,consent_granted_at,returned_count)
    values(p_org,p_admin,consent.granted_by,consent.granted_at,jsonb_array_length(items));
  return jsonb_build_object('company',company,'expires_at',consent.expires_at,'total',total,'items',items);
end $$;

revoke all on function public.set_support_product_consent(uuid,uuid,uuid,text),public.list_support_product_organizations(uuid,text,integer),public.read_support_product_catalog(uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.set_support_product_consent(uuid,uuid,uuid,text),public.list_support_product_organizations(uuid,text,integer),public.read_support_product_catalog(uuid,uuid,text,integer) to service_role;
notify pgrst,'reload schema';
commit;
