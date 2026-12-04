-- Skleggle — independent backend schema (Supabase / Postgres).
-- Run this once in the Supabase SQL editor. See SUPABASE_SETUP.md.
--
-- The app has no accounts: players join a lobby with a code, and the game is
-- shared between every seat at the table. Every table is therefore readable and
-- writable with the public anon key. What protects a game from two players
-- overwriting each other is the `version` column: a write only lands if it
-- matches the version that was read (compare-and-swap), so the database
-- serialises state changes.

create extension if not exists pgcrypto;

create table if not exists public.sk_games (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'active' check (status in ('lobby', 'active', 'finished')),
  mode text not null default 'hotseat' check (mode in ('hotseat', 'online')),
  code text,
  state jsonb not null,
  version integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists sk_games_code_idx on public.sk_games (code);
create index if not exists sk_games_created_idx on public.sk_games (created_at desc);

-- character edits made in the roster editor
create table if not exists public.sk_hero_overrides (
  hero_id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- card edits made in the deck editor
create table if not exists public.sk_deck_overrides (
  card_id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.sk_games enable row level security;
alter table public.sk_hero_overrides enable row level security;
alter table public.sk_deck_overrides enable row level security;

-- games: anyone holding the anon key can start a game, read the board and write
-- a validated move (guarded by the version column above)
drop policy if exists "sk_games read" on public.sk_games;
create policy "sk_games read" on public.sk_games for select using (true);
drop policy if exists "sk_games insert" on public.sk_games;
create policy "sk_games insert" on public.sk_games for insert with check (true);
drop policy if exists "sk_games update" on public.sk_games;
create policy "sk_games update" on public.sk_games for update using (true) with check (true);

-- roster + deck edits: shared by every player, so they are open as well
drop policy if exists "sk_hero_overrides all" on public.sk_hero_overrides;
create policy "sk_hero_overrides all" on public.sk_hero_overrides for all using (true) with check (true);
drop policy if exists "sk_deck_overrides all" on public.sk_deck_overrides;
create policy "sk_deck_overrides all" on public.sk_deck_overrides for all using (true) with check (true);