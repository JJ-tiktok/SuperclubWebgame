import { isSuperclub2 } from "./ruleset";
import { BOARD_GOAL_REWARDS, DERBY_WIN_PRESTIGE } from "./superclub2";
import type { ClubStatus } from "@/lib/game/types";
import { getClubPlayerDisplayName } from "@/lib/lobby/player-names";
import { SPONSOR_PRESTIGE_LABELS } from "@/lib/lobby/sponsor-deals";
import { getPrestigeTierRank } from "@/lib/lobby/sponsoring";
import { isNlzOriginPlayer } from "@/lib/lobby/youth-generator";
import type { ClubPlayerSnapshot, DraftPlayerRow, LobbyClub, LobbySettings } from "@/lib/lobby/types";

export const DEFAULT_PRESTIGE_TARGET = 100;
export const TRAINING_STARS_SEASON_CAP = 12;
export const YOUTH_PRESTIGE_SEASON_CAP = 2;
export const CONTINENTAL_WINS_ENDGAME_TRIGGER = 2;

export const PHILOSOPHY_IDS = [
  "talentschmiede",
  "transfergenie",
  "serienmeister",
  "sponsoren_liebling",
  "trainings_weltmeister",
  "underdog",
  "traditionsverein",
  "vereinsbauer",
] as const;

export type PhilosophyId = (typeof PHILOSOPHY_IDS)[number];

export type PhilosophyDefinition = {
  id: PhilosophyId;
  label: string;
  description: string;
  goal: string;
  reward: number;
};

export const PHILOSOPHIES: PhilosophyDefinition[] = [
  {
    id: "talentschmiede",
    label: "Talentschmiede",
    description: "Entwickle Jugendspieler aus der Akademie zu Vollendung.",
    goal: "4 Academy-Talente auf Max-Wert entwickeln",
    reward: 15,
  },
  {
    id: "transfergenie",
    label: "Transfergenie",
    description: "Verkaufe gekaufte Spieler mit hohem Gewinn.",
    goal: "5 Verkäufe mit mind. 10 Mio. Gewinn (ohne Jugendspieler)",
    reward: 15,
  },
  {
    id: "serienmeister",
    label: "Serienmeister",
    description: "Dominiere die Liga über mehrere Saisons.",
    goal: "3 Gesamtliga-Titel in Folge gewinnen",
    reward: 20,
  },
  {
    id: "sponsoren_liebling",
    label: "Sponsoren-Liebling",
    description: "Erfülle Sponsorenziele und sammle Prestige.",
    goal: "20 Prestige durch erfüllte Sponsorenziele",
    reward: 15,
  },
  {
    id: "trainings_weltmeister",
    label: "Trainings-Weltmeister",
    description: "Maximiere Trainingsfortschritt über den Spielverlauf.",
    goal: "50 Trainingssterne (max. 12 pro Saison)",
    reward: 15,
  },
  {
    id: "underdog",
    label: "Der Underdog",
    description: "Gewinne die Liga mit dem schwächsten Kader.",
    goal: "Liga-Sieg mit niedrigstem Kaderwert zu Saisonbeginn",
    reward: 15,
  },
  {
    id: "traditionsverein",
    label: "Traditionsverein",
    description: "Baue auf langjährige Vereinslegenden.",
    goal: "Liga-Sieg mit 8 Spielern (4+ Saisons), davon 5 in stärkster Elf",
    reward: 15,
  },
  {
    id: "vereinsbauer",
    label: "Vereinsbauer",
    description: "Investiere in Infrastruktur auf höchstem Niveau.",
    goal: "3 verschiedene Einrichtungen auf Max-Level",
    reward: 10,
  },
];

export const PRESTIGE_CATEGORY = {
  league_champion: "league_champion",
  league_runner_up: "league_runner_up",
  manager_rank_1: "manager_rank_1",
  manager_rank_last: "manager_rank_last",
  continental_win: "continental_win",
  continental_finalist: "continental_finalist",
  continental_semifinal: "continental_semifinal",
  continental_quarterfinal: "continental_quarterfinal",
  sponsor_tier: "sponsor_tier",
  facility_max: "facility_max",
  youth_max: "youth_max",
  philosophy: "philosophy",
  board_goal: "board_goal",
  derby_win: "derby_win",
} as const;

export type PrestigeCategory = (typeof PRESTIGE_CATEGORY)[keyof typeof PRESTIGE_CATEGORY];

export const PRESTIGE_POINTS = {
  league_champion: 10,
  league_runner_up: 4,
  manager_rank_1: 3,
  manager_rank_last: -3,
  continental_win: 20,
  continental_finalist: 10,
  facility_max: 5,
  youth_max: 4,
} as const;

/** 16-team cup: only the highest round reached counts. */
export const MANAGER_CUP_PRESTIGE_POINTS = { win: 12, finalist: 7, semifinal: 4, quarterfinal: 2 } as const;

/** Prestige for a manager's cup run. `eliminatedRound` is the round of the lost match. */
export function getContinentalPrestige(
  format: NonNullable<LobbySettings["continental_format"]>,
  run: { isWinner: boolean; eliminatedRound: number | null },
): { category: PrestigeCategory; points: number } | null {
  const lostFinal = run.eliminatedRound === 2 || run.eliminatedRound === 1;
  if (format === "classic_32") {
    if (run.isWinner) return { category: PRESTIGE_CATEGORY.continental_win, points: PRESTIGE_POINTS.continental_win };
    return lostFinal ? { category: PRESTIGE_CATEGORY.continental_finalist, points: PRESTIGE_POINTS.continental_finalist } : null;
  }
  if (run.isWinner) return { category: PRESTIGE_CATEGORY.continental_win, points: MANAGER_CUP_PRESTIGE_POINTS.win };
  if (lostFinal) return { category: PRESTIGE_CATEGORY.continental_finalist, points: MANAGER_CUP_PRESTIGE_POINTS.finalist };
  if (run.eliminatedRound === 4) return { category: PRESTIGE_CATEGORY.continental_semifinal, points: MANAGER_CUP_PRESTIGE_POINTS.semifinal };
  if (run.eliminatedRound === 8) return { category: PRESTIGE_CATEGORY.continental_quarterfinal, points: MANAGER_CUP_PRESTIGE_POINTS.quarterfinal };
  return null;
}

export const SPONSOR_PRESTIGE_POINTS: Record<ClubStatus, number> = {
  newly_promoted: 3,
  established: 4,
  mid_table: 5,
  title_contender: 6,
};

export type PrestigeEarningRule = {
  label: string;
  points: string;
  frequency: string;
  note?: string;
};

export const PRESTIGE_EARNING_RULES: PrestigeEarningRule[] = [
  {
    label: "Liga-Meister",
    points: `+${PRESTIGE_POINTS.league_champion}`,
    frequency: "pro Saison",
    note: "Höchster Tabellenplatz",
  },
  {
    label: "Vizemeister",
    points: `+${PRESTIGE_POINTS.league_runner_up}`,
    frequency: "pro Saison",
  },
  {
    label: "Bester Manager",
    points: `+${PRESTIGE_POINTS.manager_rank_1}`,
    frequency: "pro Saison",
    note: "Höchster Manager-Score (nur Siegpunkte aus Manager-Spielen)",
  },
  {
    label: "Schlechtester Manager",
    points: `${PRESTIGE_POINTS.manager_rank_last}`,
    frequency: "pro Saison",
    note: "Letzter Platz Managerwertung (nur bei 2+ Managern)",
  },
  {
    label: "Continental Cup Sieg",
    points: `+${PRESTIGE_POINTS.continental_win}`,
    frequency: "pro Turnier",
    note: "Zählt auch zum Endgame (2 Siege = finale Saison)",
  },
  {
    label: "Continental Cup Finalist",
    points: `+${PRESTIGE_POINTS.continental_finalist}`,
    frequency: "pro Turnier",
    note: "Nur wenn kein eigener Sieg im selben Turnier",
  },
  {
    label: "Sponsorenziel erfüllt",
    points: `+${SPONSOR_PRESTIGE_POINTS.newly_promoted} bis +${SPONSOR_PRESTIGE_POINTS.title_contender}`,
    frequency: "pro verbrauchter Prestige-Stufe",
    note: `${SPONSOR_PRESTIGE_LABELS.newly_promoted} +3, ${SPONSOR_PRESTIGE_LABELS.established} +4, ${SPONSOR_PRESTIGE_LABELS.mid_table} +5, ${SPONSOR_PRESTIGE_LABELS.title_contender} +6`,
  },
  {
    label: "Einrichtung auf Max-Level",
    points: `+${PRESTIGE_POINTS.facility_max}`,
    frequency: "einmalig pro Einrichtung",
    note: "Training, Scouting, Stadion, Medizin, Analyse, NLZ, Bauhof",
  },
  {
    label: "Jugendtalent auf Max-Wert",
    points: `+${PRESTIGE_POINTS.youth_max}`,
    frequency: "max. 2 pro Saison",
    note: "Nur NLZ-Spieler",
  },
  {
    label: "Vereinsphilosophie erfüllt",
    points: "+10 bis +20",
    frequency: "einmalig",
    note: "Bonus je nach gewählter Philosophie in der Lobby",
  },
];

const MANAGER_CUP_EARNING_RULES: PrestigeEarningRule[] = [
  {
    label: "Continental Cup Sieg",
    points: `+${MANAGER_CUP_PRESTIGE_POINTS.win}`,
    frequency: "pro Turnier",
    note: "2 Siege lösen ebenfalls die finale Saison aus",
  },
  { label: "Continental Cup Finale", points: `+${MANAGER_CUP_PRESTIGE_POINTS.finalist}`, frequency: "pro Turnier" },
  { label: "Continental Cup Halbfinale", points: `+${MANAGER_CUP_PRESTIGE_POINTS.semifinal}`, frequency: "pro Turnier" },
  {
    label: "Continental Cup Viertelfinale",
    points: `+${MANAGER_CUP_PRESTIGE_POINTS.quarterfinal}`,
    frequency: "pro Turnier",
    note: "Im Cup zählt nur die höchste erreichte Runde",
  },
];

/** The earning rules that apply in this game: the cup part depends on its format. */
export function getPrestigeEarningRules(
  settings?: Pick<LobbySettings, "continental_format" | "continental_cup_enabled" | "ruleset"> | null,
): PrestigeEarningRule[] {
  const rules = getClassicEarningRules(settings);
  return isSuperclub2(settings) ? [...rules, ...SUPERCLUB_2_EARNING_RULES] : rules;
}

const SUPERCLUB_2_EARNING_RULES: PrestigeEarningRule[] = [
  ...(["safe", "ambitious", "risky"] as const).map((id) => {
    const goal = BOARD_GOAL_REWARDS[id];
    return {
      label: `Vorstandsziel „${goal.label}“ erreicht`,
      points: `+${goal.reward}`,
      frequency: "pro Saison",
      ...(goal.penalty < 0 ? { note: `Verfehlt: ${goal.penalty}` } : {}),
    };
  }),
  { label: "Derbysieg gegen deinen Rivalen", points: `+${DERBY_WIN_PRESTIGE}`, frequency: "pro Spiel", note: "ab Saison 2" },
];

function getClassicEarningRules(settings?: Pick<LobbySettings, "continental_format" | "continental_cup_enabled"> | null) {
  const isCupRule = (rule: PrestigeEarningRule) => rule.label.startsWith("Continental Cup");
  if (settings?.continental_cup_enabled === false) return PRESTIGE_EARNING_RULES.filter((rule) => !isCupRule(rule));
  if (settings?.continental_format !== "manager_16") return PRESTIGE_EARNING_RULES;
  const firstCupRule = PRESTIGE_EARNING_RULES.findIndex(isCupRule);
  const others = PRESTIGE_EARNING_RULES.filter((rule) => !isCupRule(rule));
  return [...others.slice(0, firstCupRule), ...MANAGER_CUP_EARNING_RULES, ...others.slice(firstCupRule)];
}

const PRESTIGE_AWARD_CATEGORY_LABELS: Record<string, string> = {
  [PRESTIGE_CATEGORY.league_champion]: "Liga-Meister",
  [PRESTIGE_CATEGORY.league_runner_up]: "Vizemeister",
  [PRESTIGE_CATEGORY.manager_rank_1]: "Bester Manager",
  [PRESTIGE_CATEGORY.manager_rank_last]: "Schlechtester Manager",
  [PRESTIGE_CATEGORY.continental_win]: "Continental Cup Sieg",
  [PRESTIGE_CATEGORY.continental_finalist]: "Continental Cup Finale",
  [PRESTIGE_CATEGORY.continental_semifinal]: "Continental Cup Halbfinale",
  [PRESTIGE_CATEGORY.continental_quarterfinal]: "Continental Cup Viertelfinale",
  [PRESTIGE_CATEGORY.sponsor_tier]: "Sponsorenziel",
  [PRESTIGE_CATEGORY.facility_max]: "Einrichtung Max-Level",
  [PRESTIGE_CATEGORY.youth_max]: "Jugendtalent Max",
  [PRESTIGE_CATEGORY.philosophy]: "Vereinsphilosophie",
  [PRESTIGE_CATEGORY.board_goal]: "Vorstandsziel",
  [PRESTIGE_CATEGORY.derby_win]: "Derbysieg",
};

export function sumPrestigeAwardPoints(awards: Array<{ points: number }>): number {
  return awards.reduce((total, award) => total + Math.trunc(Number(award.points ?? 0)), 0);
}

export function normalizePrestigeTotalFromAwards(awardSum: number): number {
  return Math.trunc(Number(awardSum));
}

export function formatPrestigeAwardPoints(points: number): string {
  const value = Math.trunc(Number(points));
  if (value > 0) {
    return `+${value}`;
  }
  return String(value);
}

export function prestigePointsClassName(points: number): string {
  const value = Math.trunc(Number(points));
  if (value < 0) {
    return "text-rose-300";
  }
  if (value > 0) {
    return "text-lime-300";
  }
  return "text-zinc-400";
}

export function prestigePointsClassNameFromLabel(pointsLabel: string): string {
  const cleaned = pointsLabel.trim().replace(/^\+/, "");
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return "text-lime-300";
  }
  return prestigePointsClassName(parsed);
}

export function formatPrestigeAwardLabel(category: string, metadata: Record<string, unknown> = {}): string {
  const base = PRESTIGE_AWARD_CATEGORY_LABELS[category] ?? category;

  if (category === PRESTIGE_CATEGORY.facility_max && typeof metadata.label === "string") {
    return `${base}: ${metadata.label}`;
  }

  if (category === PRESTIGE_CATEGORY.sponsor_tier && typeof metadata.prestige_tier === "string") {
    const tier = metadata.prestige_tier as ClubStatus;
    const tierLabel = SPONSOR_PRESTIGE_LABELS[tier] ?? metadata.prestige_tier;
    return `${base} (${tierLabel})`;
  }

  if (category === PRESTIGE_CATEGORY.philosophy && typeof metadata.philosophy_id === "string") {
    const philosophy = getPhilosophyById(metadata.philosophy_id as PhilosophyId);
    return philosophy ? `${base}: ${philosophy.label}` : base;
  }

  return base;
}

export type PrestigeState = {
  consecutive_league_titles?: number;
  consecutive_last_manager_seasons?: number;
  last_place_bonus_season?: number | null;
  last_place_bonus_claimed_season?: number | null;
  youth_max_developed?: number;
  qualified_transfer_sales?: number;
  sponsor_prestige_earned?: number;
  training_stars_total?: number;
  facilities_at_max?: string[];
  talentschmiede_count?: number;
  season_start_squad_stars?: Record<string, number>;
  talentschmiede_player_ids?: string[];
  talentschmiede_players?: Array<{ club_player_id: string; display_name: string }>;
};

export type FacilityKey =
  | "training"
  | "scouting"
  | "stadium"
  | "medical"
  | "analytics"
  | "youth_academy"
  | "construction_yard";

export const FACILITY_MAX_LEVELS: Record<FacilityKey, number> = {
  training: 4,
  scouting: 4,
  stadium: 4,
  medical: 3,
  analytics: 3,
  youth_academy: 3,
  construction_yard: 1,
};

export const FACILITY_LABELS: Record<FacilityKey, string> = {
  training: "Training",
  scouting: "Scouting",
  stadium: "Stadion",
  medical: "Medizin-Zentrum",
  analytics: "Analyse-Zentrum",
  youth_academy: "Nachwuchsleistungszentrum",
  construction_yard: "Bauhof",
};

export function isPrestigeEnabled(settings?: { prestige_enabled?: boolean } | null) {
  return settings?.prestige_enabled !== false;
}

export function getPrestigeTarget(settings?: { prestige_target?: number } | null) {
  const target = Number(settings?.prestige_target ?? DEFAULT_PRESTIGE_TARGET);
  return Number.isFinite(target) && target > 0 ? Math.trunc(target) : DEFAULT_PRESTIGE_TARGET;
}

export function getPhilosophyById(id: string | null | undefined): PhilosophyDefinition | undefined {
  return PHILOSOPHIES.find((entry) => entry.id === id);
}

export function isValidPhilosophyId(id: string): id is PhilosophyId {
  return (PHILOSOPHY_IDS as readonly string[]).includes(id);
}

export function stageForTier(tier: ClubStatus): number {
  return getPrestigeTierRank(tier) + 1;
}

export function sponsorPointsForTier(tier: ClubStatus): number {
  return SPONSOR_PRESTIGE_POINTS[tier] ?? 0;
}

export function normalizePrestigeState(value: unknown): PrestigeState {
  if (!value || typeof value !== "object") {
    return {};
  }
  const raw = value as Record<string, unknown>;
  return {
    consecutive_league_titles: Number(raw.consecutive_league_titles ?? 0) || 0,
    consecutive_last_manager_seasons: Number(raw.consecutive_last_manager_seasons ?? 0) || 0,
    last_place_bonus_season:
      raw.last_place_bonus_season == null ? null : Number(raw.last_place_bonus_season) || null,
    last_place_bonus_claimed_season:
      raw.last_place_bonus_claimed_season == null ? null : Number(raw.last_place_bonus_claimed_season) || null,
    youth_max_developed: Number(raw.youth_max_developed ?? 0) || 0,
    qualified_transfer_sales: Number(raw.qualified_transfer_sales ?? 0) || 0,
    sponsor_prestige_earned: Number(raw.sponsor_prestige_earned ?? 0) || 0,
    training_stars_total: Number(raw.training_stars_total ?? 0) || 0,
    facilities_at_max: Array.isArray(raw.facilities_at_max)
      ? raw.facilities_at_max.filter((entry): entry is string => typeof entry === "string")
      : [],
    talentschmiede_count: Number(raw.talentschmiede_count ?? 0) || 0,
    talentschmiede_player_ids: Array.isArray(raw.talentschmiede_player_ids)
      ? raw.talentschmiede_player_ids.filter((entry): entry is string => typeof entry === "string")
      : [],
    talentschmiede_players: Array.isArray(raw.talentschmiede_players)
      ? raw.talentschmiede_players
          .filter(
            (entry): entry is { club_player_id: string; display_name: string } =>
              Boolean(entry) &&
              typeof entry === "object" &&
              typeof (entry as { club_player_id?: unknown }).club_player_id === "string" &&
              typeof (entry as { display_name?: unknown }).display_name === "string",
          )
          .map((entry) => ({
            club_player_id: entry.club_player_id,
            display_name: entry.display_name,
          }))
      : [],
    season_start_squad_stars:
      raw.season_start_squad_stars && typeof raw.season_start_squad_stars === "object"
        ? Object.fromEntries(
            Object.entries(raw.season_start_squad_stars as Record<string, unknown>).map(([key, value]) => [
              key,
              Number(value ?? 0) || 0,
            ]),
          )
        : {},
  };
}

export function getFacilityLevel(
  club: Pick<
    LobbyClub,
    | "training_level"
    | "scouting_level"
    | "stadium_level"
    | "medical_center_level"
    | "analytics_hub_level"
    | "youth_academy_level"
    | "construction_yard_built"
  >,
  key: FacilityKey,
): number {
  switch (key) {
    case "training":
      return club.training_level ?? 1;
    case "scouting":
      return club.scouting_level ?? 1;
    case "stadium":
      return club.stadium_level ?? 1;
    case "medical":
      return club.medical_center_level ?? 0;
    case "analytics":
      return club.analytics_hub_level ?? 0;
    case "youth_academy":
      return club.youth_academy_level ?? 0;
    case "construction_yard":
      return club.construction_yard_built ? 1 : 0;
    default:
      return 0;
  }
}

export function isFacilityAtMax(
  club: Pick<
    LobbyClub,
    | "training_level"
    | "scouting_level"
    | "stadium_level"
    | "medical_center_level"
    | "analytics_hub_level"
    | "youth_academy_level"
    | "construction_yard_built"
  >,
  key: FacilityKey,
): boolean {
  return getFacilityLevel(club, key) >= FACILITY_MAX_LEVELS[key];
}

export function getFacilitiesAtMax(
  club: Pick<
    LobbyClub,
    | "training_level"
    | "scouting_level"
    | "stadium_level"
    | "medical_center_level"
    | "analytics_hub_level"
    | "youth_academy_level"
    | "construction_yard_built"
  >,
): FacilityKey[] {
  return (Object.keys(FACILITY_MAX_LEVELS) as FacilityKey[]).filter((key) => isFacilityAtMax(club, key));
}

export function isAcademyOriginPlayer(player: Pick<DraftPlayerRow, "metadata" | "region">): boolean {
  if (!isNlzOriginPlayer(player.metadata)) {
    return false;
  }

  if (player.region && player.region !== "academy") {
    return false;
  }

  return true;
}

export function hasReachedPlayerSkillMax(player: ClubPlayerSnapshot): boolean {
  const skillMax = Number(player.player.skill_max ?? player.player.potential_stars ?? player.current_stars);
  return Math.trunc(Number(player.current_stars)) >= Math.trunc(skillMax);
}

export function isAcademyPlayerAtMax(player: ClubPlayerSnapshot): boolean {
  return isAcademyOriginPlayer(player.player) && Number(player.current_stars) >= 5 && hasReachedPlayerSkillMax(player);
}

export function isNlzPlayerAtMax(player: ClubPlayerSnapshot): boolean {
  // Classic talents always reach six; the 2.0 talents with a ceiling of four stars earn nothing.
  return isNlzOriginPlayer(player.player.metadata) && Number(player.current_stars) >= 5 && hasReachedPlayerSkillMax(player);
}

export function sumTrainingStarsForSeason(
  transactions: Array<{ metadata: unknown }>,
  seasonNumber: number,
): number {
  let total = 0;
  for (const transaction of transactions) {
    const metadata = transaction.metadata as Record<string, unknown> | null;
    if (!metadata || Number(metadata.season_number) !== seasonNumber) {
      continue;
    }
    const before = Number(metadata.before_stars ?? 0);
    const after = Number(metadata.after_stars ?? 0);
    if (after > before) {
      total += after - before;
    }
  }
  return total;
}

export function capTrainingStarsForPhilosophy(seasonStars: number): number {
  return Math.min(seasonStars, TRAINING_STARS_SEASON_CAP);
}

export type PhilosophyProgress = {
  current: number;
  target: number;
  label: string;
  slots?: Array<{ club_player_id: string; display_name: string } | null>;
};

export function getTalentschmiedePhilosophyProgress(
  state: PrestigeState,
  squad?: ClubPlayerSnapshot[],
): PhilosophyProgress {
  const synced = squad ? syncTalentschmiedeState(state, squad) : state;
  const tracked = synced.talentschmiede_players ?? [];
  const slots = Array.from({ length: 4 }, (_, index) => tracked[index] ?? null);

  return {
    current: tracked.length,
    target: 4,
    label: "Academy-Talente auf Max",
    slots,
  };
}

export function getPhilosophyProgress(
  philosophyId: PhilosophyId | null | undefined,
  state: PrestigeState,
  context: { squad?: ClubPlayerSnapshot[] } = {},
): PhilosophyProgress | null {
  if (!philosophyId) {
    return null;
  }

  switch (philosophyId) {
    case "talentschmiede":
      return getTalentschmiedePhilosophyProgress(state, context.squad);
    case "transfergenie":
      return { current: state.qualified_transfer_sales ?? 0, target: 5, label: "Qualifizierte Verkäufe" };
    case "serienmeister":
      return { current: state.consecutive_league_titles ?? 0, target: 3, label: "Ligatitel in Folge" };
    case "sponsoren_liebling":
      return { current: state.sponsor_prestige_earned ?? 0, target: 20, label: "Sponsor-Prestige" };
    case "trainings_weltmeister":
      return { current: state.training_stars_total ?? 0, target: 50, label: "Trainingssterne" };
    case "vereinsbauer":
      return { current: state.facilities_at_max?.length ?? 0, target: 3, label: "Max-Einrichtungen" };
    case "underdog":
    case "traditionsverein":
      return { current: 0, target: 1, label: "Einmaliges Saisonziel" };
    default:
      return null;
  }
}

export function isPhilosophyFulfilled(
  philosophyId: PhilosophyId,
  state: PrestigeState,
  context: {
    wonLeagueThisSeason?: boolean;
    wasUnderdogAtSeasonStart?: boolean;
    traditionsvereinMet?: boolean;
  } = {},
): boolean {
  switch (philosophyId) {
    case "talentschmiede":
      return getTalentschmiedePhilosophyProgress(state).current >= 4;
    case "transfergenie":
      return (state.qualified_transfer_sales ?? 0) >= 5;
    case "serienmeister":
      return (state.consecutive_league_titles ?? 0) >= 3;
    case "sponsoren_liebling":
      return (state.sponsor_prestige_earned ?? 0) >= 20;
    case "trainings_weltmeister":
      return (state.training_stars_total ?? 0) >= 50;
    case "vereinsbauer":
      return (state.facilities_at_max?.length ?? 0) >= 3;
    case "underdog":
      return Boolean(context.wonLeagueThisSeason && context.wasUnderdogAtSeasonStart);
    case "traditionsverein":
      return Boolean(context.wonLeagueThisSeason && context.traditionsvereinMet);
    default:
      return false;
  }
}

export function updateConsecutiveLeagueTitles(state: PrestigeState, wonLeague: boolean): PrestigeState {
  return {
    ...state,
    consecutive_league_titles: wonLeague ? (state.consecutive_league_titles ?? 0) + 1 : 0,
  };
}

export function updateConsecutiveLastManagerSeasons(state: PrestigeState, wasLast: boolean): PrestigeState {
  return {
    ...state,
    consecutive_last_manager_seasons: wasLast ? (state.consecutive_last_manager_seasons ?? 0) + 1 : 0,
  };
}

export function applyPrestigeDeductionFloor(currentPoints: number, deduction: number): number {
  return Math.trunc(Number(currentPoints)) + Math.trunc(Number(deduction));
}

export function updateFacilitiesAtMaxState(
  state: PrestigeState,
  club: Pick<
    LobbyClub,
    | "training_level"
    | "scouting_level"
    | "stadium_level"
    | "medical_center_level"
    | "analytics_hub_level"
    | "youth_academy_level"
    | "construction_yard_built"
  >,
): PrestigeState {
  return {
    ...state,
    facilities_at_max: getFacilitiesAtMax(club),
  };
}

export function addTrainingStarsToState(state: PrestigeState, seasonStars: number): PrestigeState {
  const capped = capTrainingStarsForPhilosophy(seasonStars);
  return {
    ...state,
    training_stars_total: (state.training_stars_total ?? 0) + capped,
  };
}

export function addSponsorPrestigeToState(state: PrestigeState, points: number): PrestigeState {
  return {
    ...state,
    sponsor_prestige_earned: (state.sponsor_prestige_earned ?? 0) + points,
  };
}

export function syncTalentschmiedeState(state: PrestigeState, squad: ClubPlayerSnapshot[]): PrestigeState {
  const playersById = new Map<string, { club_player_id: string; display_name: string }>();

  for (const entry of state.talentschmiede_players ?? []) {
    playersById.set(entry.club_player_id, entry);
  }

  for (const id of state.talentschmiede_player_ids ?? []) {
    if (playersById.has(id)) {
      continue;
    }

    const onSquad = squad.find((player) => player.id === id);
    if (onSquad && isAcademyPlayerAtMax(onSquad)) {
      playersById.set(id, {
        club_player_id: id,
        display_name: getClubPlayerDisplayName(onSquad),
      });
    }
  }

  for (const player of squad) {
    if (!isAcademyPlayerAtMax(player) || playersById.has(player.id)) {
      continue;
    }

    playersById.set(player.id, {
      club_player_id: player.id,
      display_name: getClubPlayerDisplayName(player),
    });
  }

  const players = Array.from(playersById.values());

  return {
    ...state,
    talentschmiede_players: players,
    talentschmiede_player_ids: players.map((player) => player.club_player_id),
    talentschmiede_count: players.length,
  };
}

export function incrementTalentschmiedeForPlayer(state: PrestigeState, player: ClubPlayerSnapshot): PrestigeState {
  if (!isAcademyPlayerAtMax(player)) {
    return state;
  }

  return syncTalentschmiedeState(state, [player]);
}

export function incrementQualifiedTransferSales(state: PrestigeState): PrestigeState {
  return {
    ...state,
    qualified_transfer_sales: (state.qualified_transfer_sales ?? 0) + 1,
  };
}

export type PrestigeClubRow = {
  club_id: string;
  club_name: string;
  club_color?: string | null;
  manager_name: string;
  prestige_points: number;
  continental_wins: number;
  philosophy_id?: string | null;
  philosophy_fulfilled?: boolean;
  season_rank?: number | null;
};

export function shouldTriggerFinalSeason(
  clubs: Array<Pick<PrestigeClubRow, "prestige_points" | "continental_wins">>,
  target: number,
): boolean {
  return clubs.some(
    (club) => club.prestige_points >= target || club.continental_wins >= CONTINENTAL_WINS_ENDGAME_TRIGGER,
  );
}

export function resolvePrestigeWinner(clubs: PrestigeClubRow[]): PrestigeClubRow | null {
  if (clubs.length === 0) {
    return null;
  }

  return [...clubs].sort((left, right) => {
    if (right.prestige_points !== left.prestige_points) {
      return right.prestige_points - left.prestige_points;
    }
    if (right.continental_wins !== left.continental_wins) {
      return right.continental_wins - left.continental_wins;
    }
    const leftRank = left.season_rank ?? 999;
    const rightRank = right.season_rank ?? 999;
    if (leftRank !== rightRank) {
      return leftRank - rightRank;
    }
    return left.club_name.localeCompare(right.club_name, "de");
  })[0];
}

export function checkTraditionsverein(
  squad: ClubPlayerSnapshot[],
  lineupPlayerIds: Set<string>,
): boolean {
  const tenurePlayers = squad.filter((player) => Number(player.seasons_at_club ?? 1) >= 4);
  if (tenurePlayers.length < 8) {
    return false;
  }
  const inStrongestEleven = tenurePlayers.filter((player) => lineupPlayerIds.has(player.id));
  return inStrongestEleven.length >= 5;
}

export function getStrongestElevenPlayerIds(squad: ClubPlayerSnapshot[]): Set<string> {
  return new Set(
    [...squad]
      .sort((left, right) => {
        const starsDiff = Number(right.current_stars) - Number(left.current_stars);
        if (starsDiff !== 0) {
          return starsDiff;
        }
        return left.id.localeCompare(right.id);
      })
      .slice(0, 11)
      .map((player) => player.id),
  );
}

export const MIN_TRANSFER_PROFIT = 9_000_000;

export function isQualifiedTransferProfit(salePrice: number, purchasePrice: number | null | undefined): boolean {
  const purchase = Number(purchasePrice ?? 0);
  if (purchase <= 0) {
    return false;
  }

  return salePrice - purchase >= MIN_TRANSFER_PROFIT;
}
