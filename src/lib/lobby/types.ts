import type { BoardGoalOption, SeasonChronicle, SeasonSponsorOption } from "./superclub2";

export type LobbyPhase =
  | "lobby"
  | "draft"
  | "offseason_finance"
  | "offseason_training"
  | "offseason_scouting"
  | "offseason_investments"
  | "off_season"
  | "deadline_day"
  | "prematch"
  | "match"
  | "season"
  | "season_end"
  | "champions_league"
  | "completed";

export type LobbySettings = {
  /** Rules of this game, fixed when it is created. Missing: classic rules. */
  ruleset?: "classic" | "superclub_2";
  starting_money: number;
  max_draft_stars: number;
  match_points_mode?: "classic_6_2_0" | "football_3_1_0";
  season_mode?: "double_round_robin" | "five_match";
  target_league_size?: number;
  seasonNumber?: number;
  turn_timeout_seconds: number;
  /** Host-selected CPU team IDs (global catalog); order preserved for season fill. */
  cpu_team_ids?: string[];
  /** Continental Cup after even seasons from season 2 onward (default: enabled). */
  continental_cup_enabled?: boolean;
  /** Sponsor contracts and sponsor-triggered effects (default: enabled). */
  sponsoring_enabled?: boolean;
  /** Archetype match effects and archetype UI helpers (default: enabled). */
  archetypes_enabled?: boolean;
  /** Prestige win condition system (default: enabled). */
  prestige_enabled?: boolean;
  /** Prestige points needed to trigger final season (older games without a value: 100). */
  prestige_target?: number;
  /** Latest possible final season, chosen in the lobby. Missing: no cap. */
  season_cap?: number;
  /** Cup rules of this game. Missing: games from before the 16-team cup keep the 32-team one. */
  continental_format?: "classic_32" | "manager_16";
  /** Season marked as final, by the prestige trigger or by the host. */
  final_season_number?: number;
};

export type ClubTemplate = {
  id: string;
  name: string;
  slogan: string;
  color: string;
  tailwind: string;
  vibe: string;
};

export type LobbyGame = {
  id: string;
  room_code: string;
  phase: LobbyPhase;
  host_clerk_user_id: string;
  current_turn_club_id?: string | null;
  settings: LobbySettings;
  live_seq?: number;
  save_name?: string | null;
  save_status?: "active" | "paused" | "completed";
  save_version?: number;
  last_saved_at?: string | null;
  last_saved_by_clerk_user_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type LobbyClub = {
  id: string;
  game_id: string;
  clerk_user_id: string;
  club_template_id?: string | null;
  club_name: string;
  club_slogan?: string | null;
  club_color?: string | null;
  manager_name: string;
  money: number;
  points: number;
  season_rank?: number;
  status?: string;
  attractiveness_stars?: number;
  stadium_level?: number;
  scouting_level?: number;
  training_level?: number;
  medical_center_level?: number;
  analytics_hub_level?: number;
  youth_academy_level?: number;
  construction_yard_built?: boolean;
  medical_heals_used_season?: number;
  staff_heals_window?: string | null;
  staff_heals_used?: number;
  nlz_archetype_respecs_used_season?: number;
  offseason_scouting_capacity?: number | null;
  offseason_training_capacity?: number | null;
  status_override?: string | null;
  status_override_until_season?: number | null;
  stadium_level_cap?: number | null;
  stadium_level_cap_until_season?: number | null;
  supercup_cards?: number;
  captain_boost_rank?: number | null;
  captain_club_player_id?: string | null;
  squad_stars?: number;
  squad_size?: number;
  is_ready: boolean;
  image_url?: string | null;
  prestige_points?: number;
  continental_wins?: number;
  philosophy_id?: string | null;
  philosophy_fulfilled?: boolean;
  prestige_state?: Record<string, unknown> | null;
  created_at?: string;
};

export type LobbyMember = {
  id: string;
  game_id: string;
  clerk_user_id: string;
  display_name: string;
  image_url?: string | null;
  is_host: boolean;
  phase_done?: boolean;
  phase_done_at?: string | null;
  joined_at?: string;
};

export type DraftPickSnapshot = {
  pickIndex: number;
  clubId: string;
  playerId: string;
  pickedAt?: string;
};

export type DraftPlayerRow = {
  id: string;
  content_key?: string | null;
  display_name: string;
  position: string;
  eligible_positions?: string[] | null;
  attacker_archetype?: PlayerArchetype | null;
  defender_archetype?: PlayerArchetype | null;
  role?: string | null;
  nationality?: string | null;
  age?: number | null;
  age_group?: string | null;
  base_stars: number;
  potential_stars: number;
  skill_max?: number | null;
  veteran_fallback?: number | null;
  chemistry_left?: boolean | null;
  chemistry_right?: boolean | null;
  chemistry_symbol?: string | null;
  scouting_price?: number | null;
  minimum_bid?: number | null;
  region?: string | null;
  metadata?: Record<string, unknown> | null;
  visibility?: string | null;
};

export type PlayerArchetype = "alpha" | "beta" | "gamma";

export type DraftRoundSnapshot = {
  id: string;
  game_id: string;
  round_index: number;
  board_player_ids: string[];
  pick_order_club_ids: string[];
  picks: DraftPickSnapshot[];
  completed: boolean;
  created_at: string;
  board_players: DraftPlayerRow[];
  current_pick_index: number;
  current_club_id: string | null;
  squad_counts: Record<string, number>;
};

export type DeadlineAuctionStatus = "scheduled" | "open" | "resolving" | "resolved" | "passed";

export type DeadlineBidSnapshot = {
  id: string;
  auction_id: string;
  club_id: string;
  amount: number;
  locked: boolean;
  created_at: string;
};

export type DeadlineAuctionSnapshot = {
  id: string;
  game_id: string;
  player_id: string;
  status: DeadlineAuctionStatus;
  minimum_bid: number;
  winning_club_id?: string | null;
  opened_by_club_id?: string | null;
  season_number: number;
  auction_index: number;
  current_bid_club_id?: string | null;
  current_amount: number;
  turn_started_at?: string | null;
  passed_club_ids: string[];
  bid_order_club_ids: string[];
  created_at: string;
  resolved_at?: string | null;
  player: DraftPlayerRow;
  bids: DeadlineBidSnapshot[];
};

export type DeadlineSnapshot = {
  active_auction: DeadlineAuctionSnapshot | null;
  auction_count: number;
  auctions: DeadlineAuctionSnapshot[];
  completed_count: number;
  setup_error?: string;
};

export type ScoutingDrawStatus = "drawn" | "bought" | "passed";

export type ScoutingDrawSnapshot = {
  id: string;
  game_id: string;
  club_id: string;
  season_number: number;
  pile_key: string;
  draw_index: number;
  player_id: string;
  status: ScoutingDrawStatus;
  created_at: string;
  resolved_at?: string | null;
  player: DraftPlayerRow;
};

export type ScoutingClubStatusSnapshot = {
  bought_count: number;
  capacity: number;
  club_id: string;
  draw_count: number;
  finished: boolean;
  open_count: number;
  passed_count: number;
  sales_count: number;
};

export type ScoutingSnapshot = {
  all_finished: boolean;
  current_club_id: string | null;
  draws: ScoutingDrawSnapshot[];
  next_pending_club_id: string | null;
  sales_by_club_id: Record<string, number>;
  status_by_club_id: Record<string, ScoutingClubStatusSnapshot>;
};

export type ClubPlayerSnapshot = {
  id: string;
  club_id: string;
  player_id: string;
  custom_name?: string | null;
  current_stars: number;
  current_zone: string;
  injured: boolean;
  lineup_slot?: number | null;
  acquired_at?: string;
  seasons_at_club?: number;
  stars_at_acquisition?: number;
  unavailable_until_season?: number | null;
  purchase_price?: number | null;
  player: DraftPlayerRow;
};

export type StaffCardRow = {
  id: string;
  content_key?: string | null;
  display_name: string;
  price: number;
  effects: unknown[];
  visibility?: string | null;
};

export type ClubStaffSnapshot = {
  id: string;
  staff_card_id: string;
  hired_at?: string;
  card: StaffCardRow;
};

export type StaffOfferSnapshot = {
  id: string;
  season_number: number;
  status: "open" | "resolved" | "declined";
  offered_card_ids: string[];
  chosen_card_id?: string | null;
  offered_cards: StaffCardRow[];
};

export type GameChangerCategory = "good_news" | "bad_news" | "secret_weapon";

export type ClubGameChangerSnapshot = {
  id: string;
  game_changer_card_id: string;
  season_number?: number | null;
  used_at?: string | null;
  fixture_id?: string | null;
  applied_third?: number | null;
  applied_window?: string | null;
  status?: "pending" | "resolved" | "consumed" | "expired" | null;
  choice_payload?: Record<string, unknown> | null;
  resolved_payload?: Record<string, unknown> | null;
  created_at?: string | null;
  card: {
    id: string;
    content_key?: string | null;
    display_name: string;
    description: string;
    category: GameChangerCategory;
    timing: string;
    play_window?: string | null;
    draw_weight?: number | null;
    effects: unknown[];
    visibility?: string | null;
  };
};

export type ClubPendingEffectSnapshot = {
  id: string;
  club_id: string;
  season_number: number;
  effect_type: string;
  payload: Record<string, unknown>;
  scope: "next_match" | "next_transfer" | "next_offseason" | "current_offseason" | "this_season";
  consumed_at: string | null;
  fixture_id: string | null;
  source_club_game_changer_id: string | null;
  created_at: string;
};

export type InvestmentSnapshot = {
  id: string;
  game_id: string;
  club_id: string;
  season_number: number;
  action: "training" | "scouting" | "stadium" | "staff" | "medical" | "analytics" | "youth_academy" | "construction_yard";
  cost: number;
  created_at: string;
};

export type ClubFinanceSnapshot = {
  /** Club these numbers belong to. */
  club_id?: string;
  /** Staff effect on the wages; 1 without one. */
  wage_multiplier?: number;
  staff_income_bonus?: number;
  money: number;
  squad_stars: number;
  wages: number;
  stadium_income: number;
  placement_reward: number;
  /** Manager rank the placement reward is based on. */
  placement_rank?: number;
  projected_income: number;
  projected_net: number;
  /** Status after Game Changer override (Fanmarsch / Pressekonferenz). */
  effective_status?: string;
  status_override_active?: boolean;
};

export type TrainingEventSnapshot = {
  after_stars: number;
  before_stars: number;
  club_player_id: string;
  created_at: string;
  dice_roll: number;
  game_phase: string;
  guaranteed_bonus_used: boolean;
  nlz_guaranteed_used: boolean;
  id: string;
  player_id: string;
  season_number: number;
  success: boolean;
  training_level: number;
};

export type TrainingStatusSnapshot = {
  attempts_used: number;
  capacity_players: number;
  guaranteed_bonus_available: boolean;
  guaranteed_bonus_used: boolean;
  max_gain_per_player: number;
  training_level: number;
};

export type GameEventType =
  | "MEMBER_READY_CHANGED"
  | "CLUB_SELECTED"
  | "DRAFT_PICK_MADE"
  | "SCOUTING_CARD_DRAWN"
  | "SCOUTING_CARD_BOUGHT"
  | "SCOUTING_CARD_PASSED"
  | "SCOUTING_STATUS_CHANGED"
  | "AUCTION_BID_PLACED"
  | "AUCTION_PASSED"
  | "AUCTION_CLOSED"
  | "DEADLINE_INITIALIZED"
  | "LINEUP_SAVED"
  | "LINEUP_LOCKED"
  | "PLAYER_INJURED"
  | "MATCH_STARTED"
  | "MATCH_THIRD_READY_CHANGED"
  | "MATCH_THIRD_RESOLVED"
  | "MATCH_RESOLVED"
  | "MATCH_SIMULATED"
  | "SECRET_WEAPON_PLAYED"
  | "DRAW_REROLL_TRIGGERED"
  | "TRANSFER_OFFER_CREATED"
  | "TRANSFER_OFFER_RESOLVED"
  | "PHASE_CHANGED"
  | "SAVE_UPDATED"
  | "CHAT_MESSAGE_POSTED";

export type ChatMessageSnapshot = {
  id: string;
  clerk_user_id: string;
  body: string;
  created_at: string;
};

export type GameEventSnapshot = {
  actor_clerk_user_id?: string | null;
  created_at: string;
  game_id: string;
  id: string;
  payload: Record<string, unknown>;
  seq: number;
  type: GameEventType;
};

export type TransferOfferStatus = "accepted" | "cancelled" | "countered" | "declined" | "expired" | "open";

export type TransferOfferSnapshot = {
  cash_amount: number;
  created_at: string;
  created_by_club_id?: string | null;
  from_club: Pick<LobbyClub, "club_color" | "club_name" | "id">;
  from_club_id: string;
  game_id: string;
  id: string;
  offered_club_player?: ClubPlayerSnapshot | null;
  offered_club_player_id?: string | null;
  offered_player_id?: string | null;
  parent_offer_id?: string | null;
  resolved_at?: string | null;
  responder_club_id?: string | null;
  season_number: number;
  status: TransferOfferStatus;
  target_club_player?: ClubPlayerSnapshot | null;
  target_club_player_id: string;
  target_player_id: string;
  to_club: Pick<LobbyClub, "club_color" | "club_name" | "id">;
  to_club_id: string;
};

export type TransferMarketClubSnapshot = {
  club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "manager_name">;
  squad: ClubPlayerSnapshot[];
};

export type ClubSquadSnapshot = {
  club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "image_url" | "manager_name" | "squad_stars">;
  injured_count: number;
  player_count: number;
  squad: ClubPlayerSnapshot[];
  squad_stars: number;
};

export type PoachRequestStatus = "open" | "accepted" | "declined" | "cancelled";

export type PoachRequestSnapshot = {
  id: string;
  game_id: string;
  season_number: number;
  from_club_id: string;
  to_club_id: string;
  target_club_player_id: string;
  target_player_id: string;
  cash_amount: number;
  status: PoachRequestStatus;
  created_at: string;
  resolved_at?: string | null;
  from_club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "manager_name">;
  to_club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "manager_name">;
  target_club_player?: ClubPlayerSnapshot | null;
};

export type PoachableClubSnapshot = {
  attractiveness_stars: number;
  club: Pick<LobbyClub, "club_color" | "club_name" | "id" | "manager_name">;
  players: ClubPlayerSnapshot[];
};

export type TransferMarketSnapshot = {
  attractiveness_stars?: number;
  incoming_offers: TransferOfferSnapshot[];
  incoming_poach_requests: PoachRequestSnapshot[];
  manager_departures_count: number;
  other_clubs: TransferMarketClubSnapshot[];
  outgoing_offers: TransferOfferSnapshot[];
  outgoing_poach_requests: PoachRequestSnapshot[];
  poachable_clubs: PoachableClubSnapshot[];
  poach_setup_error?: string;
  setup_error?: string;
};

export type LastPlaceBonusSnapshot = {
  eligible: boolean;
  consecutive_last_seasons: number;
  blocked_reason: "consecutive_last" | null;
  pending_game_changer_choice: boolean;
};

export type ClubOverviewSnapshot = {
  season_number: number;
  sales_count: number;
  squad: ClubPlayerSnapshot[];
  staff: ClubStaffSnapshot[];
  game_changers: ClubGameChangerSnapshot[];
  pending_game_changer_choices: ClubGameChangerSnapshot[];
  pending_effects: ClubPendingEffectSnapshot[];
  investments: InvestmentSnapshot[];
  open_staff_offer: StaffOfferSnapshot | null;
  training: {
    events: TrainingEventSnapshot[];
    status: TrainingStatusSnapshot;
  };
  finance: ClubFinanceSnapshot;
  sponsor_contract: SponsorContractOverviewSnapshot | null;
  sponsor_history: SponsorContractOverviewSnapshot[];
  available_sponsor_deals: SponsorDealOverviewSnapshot[];
  sponsor_signing_allowed: boolean;
  stadium_upgrade_blocked_by_sponsor: boolean;
  sponsor_prestige_tier: string;
  sponsor_prestige_label: string;
  medical_heals_remaining?: number;
  /** Mira heals left until the next matchday is played. */
  staff_heals_remaining?: number;
  nlz_archetype_respec_available?: boolean;
  last_place_bonus?: LastPlaceBonusSnapshot | null;
};

export type SponsorContractOverviewSnapshot = {
  id: string;
  deal_id: string;
  prestige_tier: string;
  prestige_label: string;
  status: string;
  signed_season: number;
  ends_season: number;
  seasons_elapsed: number;
  progress_label: string;
  display_name: string;
  task_description: string;
  reward_description: string;
  flavor_text: string;
  duration_seasons: number;
  needs_player_pick: boolean;
  reward_pick_count: number;
  reward_type: string;
};

export type SponsorDealOverviewSnapshot = {
  id: string;
  prestige_tier: string;
  prestige_label: string;
  display_name: string;
  task_description: string;
  reward_description: string;
  flavor_text: string;
  duration_seasons: number;
};

export type CpuStrengthTier = "stark" | "mittel" | "schwach";

export type SeasonParticipantSnapshot = {
  club_id?: string | null;
  cpu_team_id?: string | null;
  cpu_strength_tier?: CpuStrengthTier | null;
  display_name: string;
  game_id: string;
  id: string;
  kind: "cpu" | "human";
  season_number: number;
};

export type SeasonStandingSnapshot = {
  draws: number;
  fixture_points_against: number;
  fixture_points_for: number;
  losses: number;
  manager_match_points?: number;
  match_points: number;
  participant: SeasonParticipantSnapshot;
  participant_id: string;
  played: number;
  rank: number;
  season_number: number;
  third_points_against: number;
  third_points_for: number;
  wins: number;
};

export type ManagerStandingSnapshot = {
  attractiveness_stars: number;
  club_id: string;
  club_name: string;
  rank: number;
  season_match_points: number;
  season_score: number;
  squad_stars: number;
  stage_score: number;
  status: string;
};

export type MatchNewsSnapshot = {
  id: string;
  game_id: string;
  fixture_id?: string | null;
  club_id?: string | null;
  club_game_changer_id?: string | null;
  category: GameChangerCategory | "injury";
  headline: string;
  detail?: string | null;
  created_at: string;
};

export type SeasonFixtureSnapshot = {
  away_cpu_lineup?: {
    att_stars: number;
    def_stars: number;
    display_name: string;
    id: string;
    mid_stars: number;
  } | null;
  away_lineup_locked: boolean;
  away_locked_att?: number | null;
  away_locked_def?: number | null;
  away_locked_mid?: number | null;
  away_participant: SeasonParticipantSnapshot;
  away_participant_id: string;
  away_score?: number | null;
  away_third_points?: number | null;
  completed_at?: string | null;
  game_id: string;
  home_cpu_lineup?: {
    att_stars: number;
    def_stars: number;
    display_name: string;
    id: string;
    mid_stars: number;
  } | null;
  home_lineup_locked: boolean;
  home_locked_att?: number | null;
  home_locked_def?: number | null;
  home_locked_mid?: number | null;
  home_participant: SeasonParticipantSnapshot;
  home_participant_id: string;
  home_score?: number | null;
  home_third_points?: number | null;
  id: string;
  matchday: number;
  match_state: "scheduled" | "in_progress" | "completed";
  current_third: number;
  home_ready_for_next_third: boolean;
  away_ready_for_next_third: boolean;
  partial_result?: Record<string, unknown> | null;
  result?: Record<string, unknown> | null;
  derby_day?: boolean | null;
  retro_win_used?: boolean | null;
  retro_win_result?: Record<string, unknown> | null;
  season_number: number;
  status: "completed" | "scheduled";
  /** Superclub 2.0 team talks; the opponent's stays null until the match is over. */
  home_talk?: string | null;
  away_talk?: string | null;
};

export type SeasonZoneBoostSnapshot = Record<"ATT" | "DEF" | "MID", number>;

export type OpponentTopPlayerSnapshot = {
  name: string;
  position?: string;
  stars: number;
};

export type OpponentLockedLineupSnapshot = {
  fixture_id: string;
  opponent_club_id: string;
  lineup: {
    starters: Array<{
      display_name: string;
      zone: string;
      stars: number;
      attacker_archetype?: PlayerArchetype | null;
      defender_archetype?: PlayerArchetype | null;
    }>;
  };
};

export type SeasonSnapshot = {
  current_matchday: number;
  fixtures: SeasonFixtureSnapshot[];
  manager_standings: ManagerStandingSnapshot[];
  /** Top-rated players per human club — visible on matchday for player recognition. */
  opponent_top_players_by_club_id?: Record<string, OpponentTopPlayerSnapshot[]>;
  /** Active next_match zone deltas per human club — visible to all managers on the matchday. */
  next_match_zone_boosts_by_club_id?: Record<string, SeasonZoneBoostSnapshot>;
  opponent_locked_lineups?: OpponentLockedLineupSnapshot[];
  setup_error?: string;
  standings: SeasonStandingSnapshot[];
};

export type ContinentalCpuTier = "underdog" | "schwer" | "sehr_schwer" | "elite";

export type ContinentalParticipantSnapshot = {
  id: string;
  kind: "human" | "cpu";
  club_id: string | null;
  display_name: string;
  bracket_seed: number;
  eliminated_round: number | null;
  cpu_strength_tier?: ContinentalCpuTier | null;
};

export type ContinentalFixtureSnapshot = {
  id: string;
  round: number;
  match_index: number;
  status: string;
  match_state: string;
  home_lineup_locked: boolean;
  away_lineup_locked: boolean;
  home_locked_def?: number | null;
  home_locked_mid?: number | null;
  home_locked_att?: number | null;
  away_locked_def?: number | null;
  away_locked_mid?: number | null;
  away_locked_att?: number | null;
  home_score?: number | null;
  away_score?: number | null;
  home_third_points?: number | null;
  away_third_points?: number | null;
  partial_result?: Record<string, unknown> | null;
  result?: Record<string, unknown> | null;
  winner_participant_id?: string | null;
  home_participant: ContinentalParticipantSnapshot;
  away_participant: ContinentalParticipantSnapshot;
  home_cpu_lineup?: { id: string; display_name: string; def_stars: number; mid_stars: number; att_stars: number } | null;
  away_cpu_lineup?: { id: string; display_name: string; def_stars: number; mid_stars: number; att_stars: number } | null;
};

export type ContinentalTournamentSnapshot = {
  id: string;
  season_number: number;
  status: string;
  current_round: number;
  prize_amount: number;
  winner_club_id: string | null;
  participants: ContinentalParticipantSnapshot[];
  fixtures: ContinentalFixtureSnapshot[];
  setup_error?: string;
};

/** One own fixture, reduced to what task hints need. */
export type OwnFixtureDigestEntry = {
  id: string;
  matchday: number;
  side: "home" | "away";
  opponent_name: string;
  opponent_kind: "human" | "cpu";
  opponent_club_id: string | null;
  own_locked: boolean;
  opponent_locked: boolean;
  status: string;
  match_state: "scheduled" | "in_progress" | "completed";
  current_third: number;
  own_ready: boolean;
  opponent_ready: boolean;
  own_score: number | null;
  opponent_score: number | null;
  own_third_points: number | null;
  opponent_third_points: number | null;
};

/**
 * Small, always loaded season summary for the current manager (every view while
 * the season runs), so task hints do not depend on which view loaded fixtures.
 */
export type OwnFixtureDigest = {
  season_number: number;
  schedule_ready: boolean;
  /** Lowest matchday that still has an unfinished fixture (any clubs). */
  current_matchday: number | null;
  /** Unfinished fixtures in the whole season, all clubs. */
  open_fixtures: number;
  /** Own next unfinished fixture. */
  next: OwnFixtureDigestEntry | null;
  /** Own most recent finished fixture. */
  last: OwnFixtureDigestEntry | null;
};

export type LobbySnapshot = {
  game: LobbyGame;
  /** Set while the season runs (season, prematch, match); see OwnFixtureDigest. */
  own_fixture?: OwnFixtureDigest | null;
  clubs: LobbyClub[];
  members: LobbyMember[];
  draft: DraftRoundSnapshot | null;
  deadline: DeadlineSnapshot | null;
  season: SeasonSnapshot | null;
  continental: ContinentalTournamentSnapshot | null;
  scouting: ScoutingSnapshot | null;
  club_squads: ClubSquadSnapshot[] | null;
  club_overview: ClubOverviewSnapshot | null;
  transfer_market: TransferMarketSnapshot | null;
  match_news: MatchNewsSnapshot[];
  /** Latest chat messages, oldest first. */
  chat?: ChatMessageSnapshot[];
  hall_of_fame: HallOfFameSnapshot | null;
  prestige: PrestigeSnapshot | null;
  /** Superclub 2.0: own decisions and the sealed bids; null in classic games. */
  rules2?: Rules2Snapshot | null;
  /** Trophies and season papers, loaded for the chronicle view and the season end. */
  history?: ClubHistorySnapshot | null;
  /** Latest bookings of the own club, newest first. */
  statement?: AccountEntrySnapshot[] | null;
};

export type AccountEntrySnapshot = { id: string; season_number: number | null; label: string; detail: string | null; amount: number; created_at: string };

type SeasonGoalSnapshot = { option_id: string; target_rank: number | null; status: "open" | "met" | "failed" };

export type Rules2Snapshot = {
  board: { last_rank: number | null; league_size: number; options: BoardGoalOption[]; chosen: SeasonGoalSnapshot | null };
  season_sponsor: { available: boolean; options: SeasonSponsorOption[]; chosen: SeasonGoalSnapshot | null };
  /** Own players with four or more stars. */
  contracts: Array<{
    club_player_id: string;
    name: string;
    position: string | null;
    stars: number;
    ends_season: number | null;
    state: "none" | "running" | "last_season" | "pending";
    renewal_cost: number;
    /** Own share if the player is released and sold at the minimum bid. */
    release_minimum: number;
  }>;
  poker: {
    bidding_open: boolean;
    deciding_clubs: string[];
    own_submitted: boolean;
    waiting_for: string[];
    listings: Array<{
      id: string;
      name: string;
      position: string | null;
      stars: number;
      max_stars: number;
      link_left: boolean;
      link_right: boolean;
      from_club_name: string | null;
      own_player: boolean;
      minimum_bid: number;
      status: "open" | "sold" | "unsold";
      winning_club_name: string | null;
      price: number | null;
      own_bid: number | null;
      /** Filled only after the reveal. */
      bids: Array<{ club_name: string; amount: number }>;
    }>;
  };
  offers: Array<{
    id: string;
    kind: "nlz" | "scouting_order";
    cost: number;
    criteria: { position?: string; min_potential?: number };
    candidates: Array<{ name: string; position: string; stars: number; max_stars: number; link_left: boolean; link_right: boolean; price: number }>;
  }>;
  scouting_order: { used: number; next_fee: number | null };
  rival: { club_id: string; club_name: string; wins: number; draws: number; losses: number } | null;
};

export type ClubHistorySnapshot = {
  papers: SeasonChronicle[];
  trophies: Array<{ club_id: string; category: string; season_number: number }>;
};

export type PrestigeAwardSnapshot = {
  id: string;
  season_number: number;
  category: string;
  ref: string;
  points: number;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type PrestigeClubSnapshot = {
  club_id: string;
  club_name: string;
  club_color?: string | null;
  manager_name: string;
  prestige_points: number;
  continental_wins: number;
  philosophy_id?: string | null;
  philosophy_label?: string | null;
  philosophy_fulfilled?: boolean;
  philosophy_progress?: {
    current: number;
    target: number;
    label: string;
    slots?: Array<{ club_player_id: string; display_name: string } | null>;
  } | null;
  season_rank?: number | null;
  awards: PrestigeAwardSnapshot[];
};

export type PrestigeSnapshot = {
  enabled: boolean;
  target: number;
  final_season_number?: number | null;
  is_final_season: boolean;
  game_completed: boolean;
  winner_club_id?: string | null;
  winner_club_name?: string | null;
  clubs: PrestigeClubSnapshot[];
  own_awards: PrestigeAwardSnapshot[];
};

export type HallOfFameCategoryId = "tenure" | "training" | "development" | "skill_max";

export type HallOfFameEntry = {
  rank: number;
  club_player_id: string;
  club_id: string;
  club_name: string;
  club_color?: string;
  display_name: string;
  position?: string;
  custom_name?: string | null;
  current_stars: number;
  metric_value: number;
  metric_label: string;
};

export type HallOfFameCategorySnapshot = {
  id: HallOfFameCategoryId;
  label: string;
  entries: HallOfFameEntry[];
};

export type HallOfFameSnapshot = {
  own_club: HallOfFameCategorySnapshot[];
  league: HallOfFameCategorySnapshot[];
};

export type SavedGameSummary = {
  ruleset_label: string;
  id: string;
  room_code: string;
  phase: LobbyPhase;
  host_clerk_user_id: string;
  save_name: string;
  save_status: "active" | "paused" | "completed";
  save_version: number;
  last_saved_at: string;
  created_at: string;
  updated_at: string;
  is_host: boolean;
  club_count: number;
  ready_count: number;
  own_club_name?: string;
  own_club_color?: string | null;
  season_number: number;
  clubs: Array<{ id: string; name: string; color?: string | null; own: boolean }>;
};

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };
