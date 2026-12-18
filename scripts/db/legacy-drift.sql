-- Changes the old Supabase database had but no SQL file in the repo contains.
-- Reconstructed from how the code and later SQL files use them.

-- market_player_pool_expand.sql and the draft overview use the utility position.
alter type public.player_position add value if not exists 'UTIL';
