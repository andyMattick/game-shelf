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
