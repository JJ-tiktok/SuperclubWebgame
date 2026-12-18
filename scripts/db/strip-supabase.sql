-- Removes everything Supabase-specific (and legacy objects the app no longer
-- uses) from a database built by replay-legacy-sql.ts, so `drizzle-kit pull`
-- sees only the app schema. Run only against a dev branch.

-- 1. Row level security: the app talks to the database from the server only.
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
  for r in select tablename from pg_tables where schemaname = 'public' and rowsecurity loop
    execute format('alter table public.%I disable row level security', r.tablename);
  end loop;
end $$;

-- 2. Legacy RPCs from the first prototype (no longer called by the app) and
--    the Clerk/Supabase JWT helpers used only by policies.
drop function if exists public.buy_scouted_player cascade;
drop function if exists public.create_game cascade;
drop function if exists public.join_game cascade;
drop function if exists public.lock_lineup cascade;
drop function if exists public.make_draft_pick cascade;
drop function if exists public.open_auction cascade;
drop function if exists public.resolve_auction cascade;
drop function if exists public.resolve_match cascade;
drop function if exists public.resolve_training cascade;
drop function if exists public.save_game_checkpoint cascade;
drop function if exists public.scout_players cascade;
drop function if exists public.start_draft cascade;
drop function if exists public.submit_bid cascade;
drop function if exists public.upgrade_investment cascade;
drop function if exists public.is_game_member cascade;
drop function if exists public.requesting_clerk_user_id cascade;

-- 3. Legacy tables from the first prototype (never read or written by the app).
drop table if exists public.match_events cascade;
drop table if exists public.lineups cascade;
drop table if exists public.matches cascade;
drop table if exists public.decks cascade;

-- 4. Supabase platform shims.
drop publication if exists supabase_realtime;
drop schema if exists realtime cascade;
drop schema if exists auth cascade;
revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all sequences in schema public from anon, authenticated, service_role;
revoke all on all functions in schema public from anon, authenticated, service_role;
revoke all on all functions in schema private from anon, authenticated, service_role;
revoke all on schema public from anon, authenticated, service_role;
revoke all on schema private from anon, authenticated, service_role;
drop role if exists anon;
drop role if exists authenticated;
drop role if exists service_role;
