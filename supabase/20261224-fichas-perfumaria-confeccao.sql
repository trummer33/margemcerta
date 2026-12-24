-- Additive migration only; preserve existing product rows, permissions and RLS.
begin;
alter table public.products
  add column if not exists niche_cost jsonb
    check (niche_cost is null or (
      semijewelry_cost is null
      and jsonb_typeof(niche_cost) = 'object'
      and coalesce(niche_cost->>'kind' in ('perfumaria','confeccao'), false)
    ));
commit;
