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
