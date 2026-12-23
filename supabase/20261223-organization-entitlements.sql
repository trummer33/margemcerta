-- One initial company; only an owner with active Multi-Loja may add units.
begin;
create or replace function public.create_owned_organization(p_user uuid,p_name text,p_business_type text,p_tax_regime text,p_tax_rate numeric,p_initial boolean)
returns public.organizations language plpgsql security definer set search_path = '' as $$
declare result public.organizations%rowtype;
begin
  if p_user is null then raise exception 'not authorized' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  if p_initial then
    select o.* into result from public.organizations o join public.organization_members m on m.organization_id=o.id where m.user_id=p_user order by o.id limit 1;
    if found then return result; end if;
  elsif not exists (
    select 1 from public.organization_members m join public.organizations o on o.id=m.organization_id
    where m.user_id=p_user and m.role='owner' and o.plan_tier='multi_loja'
      and public.subscription_has_access(o.subscription_status::text,o.current_period_end,o.billing_cycle)
  ) then
    raise exception 'Nova empresa requer Multi-Loja ativo' using errcode='42501';
  end if;
  insert into public.organizations(name,business_type,tax_regime,default_tax_rate,onboarding_completed)
    values(left(trim(p_name),100),p_business_type,p_tax_regime,p_tax_rate,not p_initial) returning * into result;
  insert into public.organization_members(organization_id,user_id,role) values(result.id,p_user,'owner');
  return result;
end $$;
revoke all on function public.create_owned_organization(uuid,text,text,text,numeric,boolean) from public,anon,authenticated;
grant execute on function public.create_owned_organization(uuid,text,text,text,numeric,boolean) to service_role;
revoke insert on public.organizations,public.organization_members from anon,authenticated;
commit;
