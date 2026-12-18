-- Functions and triggers the app still needs, taken from the old Supabase
-- database. Supabase-only parts (realtime.send, grants to anon/authenticated/
-- service_role) are removed: live updates will be sent by the app itself.

CREATE SCHEMA IF NOT EXISTS private;
--> statement-breakpoint

-- Keeps games.updated_at current on every update.
CREATE OR REPLACE FUNCTION public.touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;
--> statement-breakpoint

CREATE TRIGGER games_touch_updated_at
BEFORE UPDATE ON public.games
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
--> statement-breakpoint

-- Fills creator/responder ids and clears offered_player_id together with
-- offered_club_player_id on transfer offers.
CREATE OR REPLACE FUNCTION public.normalize_transfer_offer_offered_player()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.created_by_club_id := coalesce(new.created_by_club_id, new.from_club_id);
  new.responder_club_id := coalesce(new.responder_club_id, new.to_club_id);
  if new.offered_club_player_id is null then
    new.offered_player_id := null;
  end if;
  return new;
end;
$function$;
--> statement-breakpoint

CREATE TRIGGER transfer_offers_normalize_offered_player
BEFORE INSERT OR UPDATE ON public.transfer_offers
FOR EACH ROW EXECUTE FUNCTION public.normalize_transfer_offer_offered_player();
--> statement-breakpoint

-- Appends a live event with a gap-free per-game sequence number.
CREATE OR REPLACE FUNCTION public.append_game_event(
  p_game_id uuid,
  p_type text,
  p_actor_clerk_user_id text DEFAULT NULL::text,
  p_payload jsonb DEFAULT '{}'::jsonb
)
 RETURNS public.game_events
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_seq bigint;
  v_event public.game_events;
begin
  update public.games
  set live_seq = live_seq + 1
  where id = p_game_id
  returning live_seq into v_seq;

  if v_seq is null then
    raise exception 'Game % not found', p_game_id;
  end if;

  insert into public.game_events (game_id, seq, type, actor_clerk_user_id, payload)
  values (p_game_id, v_seq, p_type, p_actor_clerk_user_id, coalesce(p_payload, '{}'::jsonb))
  returning * into v_event;

  return v_event;
end;
$function$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.increment_club_player_tenure_for_game(p_game_id uuid)
 RETURNS void
 LANGUAGE sql
AS $function$
  update public.club_players cp
  set seasons_at_club = seasons_at_club + 1
  from public.clubs c
  where cp.club_id = c.id
    and c.game_id = p_game_id;
$function$;
--> statement-breakpoint

-- Prunes non-rule-critical history (old game_events, surplus match_news).
CREATE OR REPLACE FUNCTION private.cleanup_game_performance_history(
  p_game_id uuid,
  p_keep_events integer DEFAULT 1000,
  p_keep_match_news integer DEFAULT 50
)
 RETURNS TABLE(deleted_game_events integer, deleted_match_news integer)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'private'
AS $function$
declare
  v_deleted_events integer := 0;
  v_deleted_news integer := 0;
  v_event_floor bigint;
begin
  select max(seq) - greatest(p_keep_events, 100)
  into v_event_floor
  from public.game_events
  where game_id = p_game_id;

  if v_event_floor is not null then
    delete from public.game_events
    where game_id = p_game_id
      and seq < v_event_floor;
    get diagnostics v_deleted_events = row_count;
  end if;

  delete from public.match_news
  where id in (
    select id
    from (
      select id, row_number() over (order by created_at desc, id desc) as rn
      from public.match_news
      where game_id = p_game_id
    ) ranked
    where rn > greatest(p_keep_match_news, 10)
  );
  get diagnostics v_deleted_news = row_count;

  deleted_game_events := v_deleted_events;
  deleted_match_news := v_deleted_news;
  return next;
end;
$function$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.run_game_history_cleanup(
  p_game_id uuid,
  p_keep_events integer DEFAULT 1000,
  p_keep_match_news integer DEFAULT 50
)
 RETURNS TABLE(deleted_game_events integer, deleted_match_news integer)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'private'
AS $function$
begin
  return query
  select *
  from private.cleanup_game_performance_history(p_game_id, p_keep_events, p_keep_match_news);
end;
$function$;
