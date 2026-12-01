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
