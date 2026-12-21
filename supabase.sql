-- AMAZ Restaurant — Supabase setup  ·  v2.8 (secure · Cloud ID for license lock)
-- Run the WHOLE file once in Supabase → SQL Editor → New query → Run.  Safe to run again; existing data is kept.
-- What it does:
--   • closes the table to the public anon key (nobody can read / write / delete it directly any more)
--   • the app talks only through 4 functions that check the Shop Password of each shop
--   • keeps one copy per day for 30 days (table amaz_restaurant_hist) for restore
-- IMPORTANT: first update every device to software v2.7 and set the same Shop Password (Settings → Cloud & Sync),
-- then run this file, then press "Save & Sync Now" on the main computer. The first device that syncs sets the password.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.amaz_restaurant (shop text primary key, data jsonb, updated_at timestamptz default now());
alter table public.amaz_restaurant add column if not exists token_hash text;
create table if not exists public.amaz_restaurant_hist (id bigserial primary key, shop text not null, data jsonb, saved_at timestamptz default now());
create index if not exists amaz_restaurant_hist_shop on public.amaz_restaurant_hist (shop, saved_at desc);

alter table public.amaz_restaurant enable row level security;
alter table public.amaz_restaurant_hist enable row level security;
drop policy if exists amaz_rw on public.amaz_restaurant;          -- remove the old "everyone can do everything" rule
revoke all on public.amaz_restaurant, public.amaz_restaurant_hist from anon, authenticated;

create or replace function public.amaz_auth(p_shop text, p_token text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare h text; want text;
begin
  if p_shop is null or p_shop !~ '^[A-Za-z0-9_-]{1,40}$' then raise exception 'Invalid Shop ID'; end if;
  if p_token is null or length(p_token) < 10 then raise exception 'Shop Password must be at least 10 characters'; end if;
  want := encode(extensions.digest(p_shop || ':' || p_token, 'sha256'), 'hex');
  select token_hash into h from amaz_restaurant where shop = p_shop for update;
  if not found then insert into amaz_restaurant (shop, data, token_hash) values (p_shop, null, want); return; end if;
  if h is null then update amaz_restaurant set token_hash = want where shop = p_shop; return; end if;   -- old shop: first sync sets the password
  if h <> want then perform pg_sleep(1.5); raise exception 'Wrong Shop Password'; end if;
end $$;

create or replace function public.amaz_pull(p_shop text, p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin perform amaz_auth(p_shop, p_token); return (select data from amaz_restaurant where shop = p_shop); end $$;

create or replace function public.amaz_push(p_shop text, p_token text, p_data jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform amaz_auth(p_shop, p_token);
  if octet_length(p_data::text) > 40000000 then raise exception 'Data too large'; end if;
  if not exists (select 1 from amaz_restaurant_hist where shop = p_shop and saved_at > now() - interval '1 day') then
    insert into amaz_restaurant_hist (shop, data) select shop, data from amaz_restaurant where shop = p_shop and data is not null;
  end if;
  delete from amaz_restaurant_hist where saved_at < now() - interval '30 days';
  update amaz_restaurant set data = p_data, updated_at = now() where shop = p_shop;
end $$;

create or replace function public.amaz_snaps(p_shop text, p_token text) returns table (id bigint, saved_at timestamptz, size int)
language plpgsql security definer set search_path = public, extensions as $$
begin perform amaz_auth(p_shop, p_token);
  return query select h.id, h.saved_at, octet_length(h.data::text) from amaz_restaurant_hist h where h.shop = p_shop order by h.saved_at desc; end $$;

create or replace function public.amaz_snap(p_shop text, p_token text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin perform amaz_auth(p_shop, p_token); return (select data from amaz_restaurant_hist where shop = p_shop and id = p_id); end $$;

create table if not exists public.amaz_meta (k text primary key, v text);
alter table public.amaz_meta enable row level security;
revoke all on public.amaz_meta from anon, authenticated;
create or replace function public.amaz_cid(p_shop text, p_token text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare c text;
begin perform amaz_auth(p_shop, p_token);
  select v into c from amaz_meta where k = 'cid';
  if c is null then c := 'C-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)); insert into amaz_meta (k, v) values ('cid', c) on conflict (k) do nothing; select v into c from amaz_meta where k = 'cid'; end if;
  return c; end $$;

revoke all on function public.amaz_auth(text, text) from public, anon, authenticated;
revoke all on function public.amaz_cid(text, text) from public;
grant execute on function public.amaz_cid(text, text) to anon, authenticated;
revoke all on function public.amaz_pull(text, text), public.amaz_push(text, text, jsonb), public.amaz_snaps(text, text), public.amaz_snap(text, text, bigint) from public;
grant execute on function public.amaz_pull(text, text), public.amaz_push(text, text, jsonb), public.amaz_snaps(text, text), public.amaz_snap(text, text, bigint) to anon, authenticated;
