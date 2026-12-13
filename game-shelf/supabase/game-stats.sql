-- Game Shelf: per-game play counts for the shelf boxes ("👥 7 · 2 h ago").
-- Read-only. Returns totals only: no names and no device ids leave the database.
-- Run once in the Supabase SQL editor (safe to run again).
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
