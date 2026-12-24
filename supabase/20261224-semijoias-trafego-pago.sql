-- Additive, backwards-compatible. Run in staging first. Existing RLS,
-- organization ownership, grants and price history are unchanged.
begin;
alter table public.products
  add column if not exists semijewelry_cost jsonb
    check (semijewelry_cost is null or jsonb_typeof(semijewelry_cost) = 'object'),
  add column if not exists paid_traffic_cost numeric(14,4) not null default 0
    check (paid_traffic_cost >= 0);
commit;
