-- Online rooms for Midnight Manor (and the other games built on the same kit).
-- Run once in your Supabase project's SQL editor. No sign-in needed: a room is found by its 5-letter code.
-- Each room is one JSON document; writes only succeed on top of the version the writer saw (compare-and-set).

create table if not exists public.arcade_rooms (
  key text primary key check (key ~ '^[a-z0-9]{1,12}-room-[A-Z0-9]{4,8}$'),
  doc jsonb not null check (pg_column_size(doc) < 200000),
  rev integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.arcade_rooms enable row level security;
-- no policies: the table is only reached through the two functions below

create or replace function public.arcade_room_get(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select doc from public.arcade_rooms where key = p_key;
$$;

create or replace function public.arcade_room_put(p_key text, p_doc jsonb, p_expect integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_expect = 0 then
    insert into public.arcade_rooms (key, doc, rev) values (p_key, p_doc, 1)
      on conflict (key) do nothing;
    get diagnostics n = row_count;
    if n = 0 then -- an old room with this code: reuse it if it has been idle for a day
      update public.arcade_rooms set doc = p_doc, rev = 1, updated_at = now()
       where key = p_key and updated_at < now() - interval '1 day';
      get diagnostics n = row_count;
    end if;
    return n > 0;
  end if;
  update public.arcade_rooms set doc = p_doc, rev = p_expect + 1, updated_at = now()
   where key = p_key and rev = p_expect;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- tidy up rooms nobody has touched for a week (optional: run by hand or with pg_cron)
create or replace function public.arcade_rooms_cleanup() returns integer
language sql security definer set search_path = public as $$
  with d as (delete from public.arcade_rooms where updated_at < now() - interval '7 days' returning 1) select count(*)::int from d;
$$;

revoke all on function public.arcade_room_get(text) from public;
revoke all on function public.arcade_room_put(text, jsonb, integer) from public;
revoke all on function public.arcade_rooms_cleanup() from public, anon, authenticated;
grant execute on function public.arcade_room_get(text) to anon, authenticated;
grant execute on function public.arcade_room_put(text, jsonb, integer) to anon, authenticated;

-- ============ Score pad (leaderboards) ============
-- One row per person per match. Each device only reports the people who played on it, and a repeat report of the
-- same match is ignored, so nobody is counted twice.
create table if not exists public.arcade_results (
  id bigserial primary key,
  match_id text not null check (length(match_id) <= 80),
  game text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  player_key text not null check (length(player_key) <= 80),
  name text not null check (length(name) between 1 and 24),
  won boolean not null,
  place integer,
  mode text not null check (mode in ('bots', 'pass', 'online')),
  created_at timestamptz not null default now(),
  unique (match_id, player_key)
);
create index if not exists arcade_results_game_idx on public.arcade_results (game, player_key);
alter table public.arcade_results enable row level security;
-- no policies: reached only through the two functions below

create or replace function public.arcade_report(p_rows jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare r jsonb; n integer := 0; k integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 8 then raise exception 'Bad result.'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.arcade_results (match_id, game, player_key, name, won, place, mode)
    values (r->>'match_id', r->>'game', r->>'player_key', left(r->>'name', 24), coalesce((r->>'won')::boolean, false),
            nullif(r->>'place', '')::integer, r->>'mode')
    on conflict (match_id, player_key) do nothing;
    get diagnostics k = row_count; n := n + k;
  end loop;
  return n;
end $$;

create or replace function public.arcade_top(p_game text, p_include_bots boolean, p_limit integer)
returns table (name text, wins bigint, played bigint)
language sql stable security definer set search_path = public as $$
  select (array_agg(a.name order by a.created_at desc))[1] as name,
         count(*) filter (where a.won) as wins, count(*) as played
    from public.arcade_results a
   where (p_game is null or a.game = p_game) and (p_include_bots or a.mode <> 'bots')
   group by a.player_key
   order by wins desc, (count(*) filter (where a.won))::numeric / count(*) desc, played desc
   limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke all on function public.arcade_report(jsonb) from public;
revoke all on function public.arcade_top(text, boolean, integer) from public;
grant execute on function public.arcade_report(jsonb) to anon, authenticated;
grant execute on function public.arcade_top(text, boolean, integer) to anon, authenticated;

-- Game Shelf: per-game play counts for the shelf boxes ("👥 7 · 2 h ago").
-- Read-only. Returns totals only: no names and no device ids leave the database.
create or replace function public.arcade_game_stats()
returns table (game text, players bigint, matches bigint, last_played timestamptz, week bigint)
language sql stable security definer set search_path = public as $$
  select a.game,
         count(distinct a.player_key)                                                   as players,
         count(distinct a.match_id)                                                     as matches,
         max(a.created_at)                                                              as last_played,
         count(distinct a.match_id) filter (where a.created_at > now() - interval '7 days') as week
    from public.arcade_results a
   group by a.game;
$$;
revoke all on function public.arcade_game_stats() from public;
grant execute on function public.arcade_game_stats() to anon, authenticated;

-- ============ Open games list ============
-- Rooms waiting for players whose host chose to list them (doc.open). Only names and seat counts come back,
-- never the players' device ids. A room drops off after 15 quiet minutes; the host's screen refreshes it while it waits.
create or replace function public.arcade_room_list(p_prefix text)
returns table (key text, host text, seats jsonb, at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.key,
         null::text as host,
         coalesce((select jsonb_agg(jsonb_build_object('name', left(s->>'name', 24), 'bot', coalesce((s->>'bot')::boolean, false)))
                     from jsonb_array_elements(case when jsonb_typeof(r.doc->'seats') = 'array' then r.doc->'seats' else '[]'::jsonb end) s), '[]'::jsonb) as seats,
         r.updated_at as at
    from public.arcade_rooms r
   where r.doc->>'status' = 'lobby'
     and coalesce((r.doc->>'open')::boolean, false)
     and r.updated_at > now() - interval '15 minutes'
     and (p_prefix is null or r.key like p_prefix || '-room-%')
   order by r.updated_at desc
   limit 40;
$$;
revoke all on function public.arcade_room_list(text) from public;
grant execute on function public.arcade_room_list(text) to anon, authenticated;

-- ============ Accounts: sign in to keep your games on every device ============
-- Sign-in is Supabase's own email sign-in (password, or an emailed code). Written without SELECT ... INTO so the
-- Supabase dashboard's SQL editor doesn't mistake it for creating a table. Each account keeps one player id (cid), so
-- online seats follow you from device to device, plus your saved games and the list of rooms you're playing in.
create table if not exists public.arcade_accounts (
  user_id uuid primary key references auth.users on delete cascade,
  cid text not null check (cid ~ '^[a-z0-9]{4,16}$'),
  updated_at timestamptz not null default now()
);
create table if not exists public.arcade_user_saves (
  user_id uuid not null references auth.users on delete cascade,
  key text not null check (key ~ '^arcade:(save|rooms):[a-z0-9]{1,12}$' or key = 'arcade:profile'),
  value jsonb check (value is null or pg_column_size(value) < 400000),
  at bigint not null,
  primary key (user_id, key)
);
alter table public.arcade_accounts enable row level security;
alter table public.arcade_user_saves enable row level security;
-- no policies: reached only through arcade_account_sync, which only ever touches the signed-in person's own rows

/* p_cid: this device's player id (becomes the account's id the first time). p_items: [{key, value, at}].
 * Keeps whichever copy of each key is newer, and returns the account's id and every key. */
create or replace function public.arcade_account_sync(p_cid text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); acid text; it jsonb;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 60 then raise exception 'Bad sync.'; end if;
  insert into arcade_accounts (user_id, cid) values (uid, p_cid) on conflict (user_id) do nothing;
  acid := (select a.cid from arcade_accounts a where a.user_id = uid);
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into arcade_user_saves (user_id, key, value, at) values (uid, it->>'key', it->'value', (it->>'at')::bigint)
      on conflict (user_id, key) do update set value = excluded.value, at = excluded.at where arcade_user_saves.at < excluded.at;
  end loop;
  return jsonb_build_object('cid', acid, 'items', coalesce(
    (select jsonb_agg(jsonb_build_object('key', u.key, 'value', u.value, 'at', u.at))
       from arcade_user_saves u
      where u.user_id = uid),
    '[]'::jsonb));
end $$;
revoke all on function public.arcade_account_sync(text, jsonb) from public, anon;
grant execute on function public.arcade_account_sync(text, jsonb) to authenticated;

-- ============ "Your turn" alerts ============
-- Each online game writes doc.waitOn: the player ids it's waiting on. When that changes, the database asks the
-- turn-alert Edge Function (supabase/functions/turn-alert) to send a phone notification to those players, if they
-- are still up after 20 seconds. Setup: SETUP-ONLINE.md, "Your turn alerts".
create extension if not exists pg_net;
create table if not exists public.arcade_push_subs (
  endpoint text primary key check (length(endpoint) < 1000),
  cid text not null check (cid ~ '^[a-z0-9]{4,16}$'),
  sub jsonb not null check (pg_column_size(sub) < 4000),
  user_id uuid,
  updated_at timestamptz not null default now()
);
create index if not exists arcade_push_subs_cid on public.arcade_push_subs (cid);
create table if not exists public.arcade_push_config (
  id integer primary key default 1 check (id = 1),
  fn_url text,
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  vapid_public text,
  vapid_private text
);
alter table public.arcade_push_subs enable row level security;
alter table public.arcade_push_config enable row level security;
-- no policies: only the functions below and the Edge Function (with the service key) reach these tables

-- the turn-alert Edge Function reads and writes these with the service key (newer projects don't grant it by default)
grant select, insert, update, delete on public.arcade_push_config, public.arcade_push_subs to service_role;
grant select on public.arcade_rooms to service_role;

create or replace function public.arcade_push_setup(p_url text) returns text
language sql security definer set search_path = public as $$
  insert into arcade_push_config (id, fn_url) values (1, p_url) on conflict (id) do update set fn_url = excluded.fn_url;
  select 'Turn alerts will call ' || p_url;
$$;
revoke all on function public.arcade_push_setup(text) from public, anon, authenticated;

create or replace function public.arcade_push_key() returns text
language sql stable security definer set search_path = public as $$ select vapid_public from arcade_push_config where id = 1; $$;
create or replace function public.arcade_push_register(p_cid text, p_sub jsonb) returns boolean
language sql security definer set search_path = public as $$
  insert into arcade_push_subs (endpoint, cid, sub, user_id) values (p_sub->>'endpoint', p_cid, p_sub, auth.uid())
    on conflict (endpoint) do update set cid = excluded.cid, sub = excluded.sub, user_id = excluded.user_id, updated_at = now();
  select true;
$$;
create or replace function public.arcade_push_unregister(p_endpoint text) returns boolean
language sql security definer set search_path = public as $$ delete from arcade_push_subs where endpoint = p_endpoint; select true; $$;
revoke all on function public.arcade_push_key() from public;
revoke all on function public.arcade_push_register(text, jsonb) from public;
revoke all on function public.arcade_push_unregister(text) from public;
grant execute on function public.arcade_push_key() to anon, authenticated;
grant execute on function public.arcade_push_register(text, jsonb) to anon, authenticated;
grant execute on function public.arcade_push_unregister(text) to anon, authenticated;

create or replace function public.arcade_rooms_turn_alert() returns trigger
language plpgsql security definer set search_path = public as $$
declare cfg arcade_push_config;
begin
  if new.doc->'waitOn' is not distinct from old.doc->'waitOn' then return new; end if;
  if new.doc->>'status' <> 'play' or new.doc->'paused' is not null and new.doc->'paused' <> 'null'::jsonb then return new; end if;
  if jsonb_typeof(new.doc->'waitOn') <> 'array' or jsonb_array_length(new.doc->'waitOn') = 0 then return new; end if;
  cfg := (select c from arcade_push_config c where c.id = 1);
  if cfg.fn_url is null or cfg.vapid_public is null then return new; end if;
  if not exists (select 1 from arcade_push_subs s where s.cid in (select jsonb_array_elements_text(new.doc->'waitOn'))) then return new; end if;
  perform net.http_post(url := cfg.fn_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-arcade-secret', cfg.secret),
    body := jsonb_build_object('key', new.key, 'waitOn', new.doc->'waitOn'),
    timeout_milliseconds := 10000);
  return new;
end $$;
drop trigger if exists arcade_rooms_turn_alert on public.arcade_rooms;
create trigger arcade_rooms_turn_alert after update on public.arcade_rooms for each row execute function public.arcade_rooms_turn_alert();

-- ============ Suggestion box ============
-- Players send ideas for a game (or the shelf) with no name and no sign-in. Nobody can read them with the public key:
-- the weekly reader (a GitHub Action) uses a reader key that only the owner sets up. Run this once in the SQL editor,
-- then run:  select public.arcade_suggest_setup();  and keep the key it shows (SETUP-ONLINE.md, "7. Suggestion box").
create table if not exists public.arcade_suggestions (
  id bigserial primary key,
  game text not null check (game ~ '^[a-z0-9-]{2,40}$'),
  body text not null check (length(body) between 3 and 500),
  created_at timestamptz not null default now()
);
create index if not exists arcade_suggestions_at_idx on public.arcade_suggestions (created_at);
alter table public.arcade_suggestions enable row level security;
-- no policies: reached only through the functions below

create table if not exists public.arcade_suggest_config (
  id integer primary key check (id = 1),
  reader_key text not null
);
alter table public.arcade_suggest_config enable row level security;

create or replace function public.arcade_suggest(p_game text, p_body text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  -- a flood guard: at most 300 a day for the whole shelf
  if (select count(*) from arcade_suggestions where created_at > now() - interval '1 day') >= 300 then return false; end if;
  insert into arcade_suggestions (game, body) values (left(p_game, 40), left(btrim(p_body), 500));
  return true;
end $$;

-- the owner runs this once; it makes (or remakes) the reader key and shows it
create or replace function public.arcade_suggest_setup() returns text
language plpgsql security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into arcade_suggest_config (id, reader_key) values (1, k) on conflict (id) do update set reader_key = excluded.reader_key;
  return k;
end $$;

create or replace function public.arcade_suggestions_read(p_key text, p_since timestamptz)
returns table (id bigint, game text, body text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.game, s.body, s.created_at from arcade_suggestions s
   where exists (select 1 from arcade_suggest_config c where c.id = 1 and c.reader_key = p_key)
     and s.created_at > coalesce(p_since, now() - interval '7 days')
   order by s.game, s.created_at
   limit 1000;
$$;

revoke all on function public.arcade_suggest(text, text) from public;
revoke all on function public.arcade_suggest_setup() from public;
revoke all on function public.arcade_suggestions_read(text, timestamptz) from public;
grant execute on function public.arcade_suggest(text, text) to anon, authenticated;
grant execute on function public.arcade_suggestions_read(text, timestamptz) to anon, authenticated;
-- arcade_suggest_setup is left to the SQL editor (the owner), never the public key
