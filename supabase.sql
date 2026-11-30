-- AMAZ Restaurant — Supabase setup (run once in Supabase → SQL Editor)
create table if not exists amaz_restaurant (
  shop text primary key,
  data jsonb,
  updated_at timestamptz default now()
);
alter table amaz_restaurant enable row level security;
-- Allow the app (anon key) to read & write. For stronger security use a separate Supabase project per client.
drop policy if exists amaz_rw on amaz_restaurant;
create policy amaz_rw on amaz_restaurant for all to anon using (true) with check (true);
