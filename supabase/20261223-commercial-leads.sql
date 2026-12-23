-- Service-only commercial lead intake; durable limits shared by all instances.
begin;
create table if not exists public.commercial_lead_rate (
 bucket text primary key,
 count integer not null check(count > 0),
 expires_at timestamptz not null
);
alter table public.commercial_lead_rate enable row level security;
revoke all on public.commercial_lead_rate from public,anon,authenticated;
revoke insert on public.commercial_leads from public,anon,authenticated;
grant select,insert on public.commercial_leads to service_role;
create or replace function public.submit_commercial_lead(p_ip_hash text,p_name text,p_email text,p_whatsapp text,p_company text,p_plan text,p_organization uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare bucket_key text; n integer; existing uuid; lead_id uuid;
begin
 if p_ip_hash !~ '^[0-9a-f]{64}$' or length(p_name) not between 2 and 120 or length(p_email) not between 3 and 160 or length(p_whatsapp)>30 or length(p_company)>120 or p_plan not in ('essencial','pro','multi_loja') then raise exception 'invalid lead'; end if;
 bucket_key := p_ip_hash || ':' || floor(extract(epoch from now())/600)::text;
 insert into public.commercial_lead_rate as r(bucket,count,expires_at) values(bucket_key,1,now()+interval '20 minutes')
 on conflict(bucket) do update set count=r.count+1 returning count into n;
 if n>5 then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended('lead:'||lower(p_email),0));
 select id into existing from public.commercial_leads where lower(email)=lower(p_email) and created_at>now()-interval '10 minutes' order by created_at desc limit 1;
 if existing is not null then return existing; end if;
 insert into public.commercial_leads(organization_id,name,email,whatsapp,company_name,plan_interest) values(p_organization,p_name,lower(p_email),p_whatsapp,p_company,p_plan) returning id into lead_id;
 return lead_id;
end $$;
revoke all on function public.submit_commercial_lead(text,text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.submit_commercial_lead(text,text,text,text,text,text,uuid) to service_role;
commit;
