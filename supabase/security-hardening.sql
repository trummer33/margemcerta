-- ============================================================================
-- MargemCerta — Endurecimento de segurança (idempotente)
-- Execute no SQL Editor do Supabase depois do schema.sql.
-- ============================================================================

-- 1. Ninguém cria empresa ou vínculo de membro pelo navegador.
--    O cadastro usa o trigger handle_new_user_organization (security definer),
--    que não depende destas políticas. Antes, qualquer usuário logado podia se
--    inserir como membro de QUALQUER empresa (bastava saber o id).
drop policy if exists "org_members_insert_self" on public.organization_members;
drop policy if exists "organizations_insert_authenticated" on public.organizations;

-- 2. Campos de cobrança só mudam pelo servidor (service_role / webhooks).
--    Usuários logados continuam podendo editar nome, regime, alíquota etc.
create or replace function public.protect_organization_billing_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.plan_tier := old.plan_tier;
    new.subscription_status := old.subscription_status;
    new.stripe_customer_id := old.stripe_customer_id;
    new.stripe_subscription_id := old.stripe_subscription_id;
    new.current_period_end := old.current_period_end;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_organization_billing_fields on public.organizations;
create trigger protect_organization_billing_fields
  before update on public.organizations
  for each row execute function public.protect_organization_billing_fields();
