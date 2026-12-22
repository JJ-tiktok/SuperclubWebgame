/**
 * Rules of "Superclub 2.0" as pure functions. The server modules, the task list,
 * the UI texts and the balancing simulator all read their numbers from here.
 */
import { getManagerCupCpuPowers, getManagerCupReference } from "./continental-cup";
import type { TacticalZone } from "./season";
import { buildYouthPlayerSeed } from "./youth-generator";

const MILLION = 1_000_000;

// ---------------------------------------------------------------------------
// CPU league
// ---------------------------------------------------------------------------

/**
 * Strength of the CPU teams in the league, strongest first. The favourite is
 * measured against the best manager, the others against the managers' level, so
 * the title stays open from the first to the last season.
 */
export function getLeagueCpuStrengths(managerStrengths: number[], seasonNumber: number, cpuCount: number) {
  const reference = getManagerCupReference(managerStrengths, seasonNumber);
  const favouriteLead = seasonNumber <= 3 ? 0 : 1;
  return Array.from({ length: cpuCount }, (_, index) => {
    const base = index === 0 ? reference.top + favouriteLead : reference.level - Math.min(2, Math.ceil((index - 1) / 2));
    return Math.max(3, Math.round(base));
  });
}

/** Zone powers of a CPU team for one league match, with a random formation. */
export function getLeagueCpuPowers(strength: number, random: () => number = Math.random) {
  return getManagerCupCpuPowers(strength, Math.floor(random() * 3));
}

// ---------------------------------------------------------------------------
// Board goals
// ---------------------------------------------------------------------------

export type BoardGoalId = "safe" | "ambitious" | "risky";
export type BoardGoalOption = {
  id: BoardGoalId;
  label: string;
  /** Highest league rank that still fulfils the goal. */
  targetRank: number;
  reward: number;
  penalty: number;
};

export const BOARD_GOAL_REWARDS: Record<BoardGoalId, { label: string; reward: number; penalty: number }> = {
  safe: { label: "Sicher", reward: 2, penalty: 0 },
  ambitious: { label: "Ehrgeizig", reward: 4, penalty: 0 },
  risky: { label: "Riskant", reward: 7, penalty: -2 },
};

/** Three goals measured against last season's league rank; without one the board expects a second place. */
export function getBoardGoalOptions(lastLeagueRank: number | null, leagueSize: number): BoardGoalOption[] {
  const expected = Math.min(Math.max(Math.trunc(lastLeagueRank ?? 2), 1), leagueSize);
  const ranks: Record<BoardGoalId, number> = {
    safe: Math.min(leagueSize - 1, expected + 2),
    ambitious: Math.min(leagueSize - 2, expected + 1),
    risky: Math.max(1, Math.min(leagueSize - 3, expected)),
  };
  return (["safe", "ambitious", "risky"] as const).map((id) => ({ id, targetRank: ranks[id], ...BOARD_GOAL_REWARDS[id] }));
}

export function describeTargetRank(rank: number) {
  return rank <= 1 ? "Meister werden" : `Mindestens Platz ${rank} in der Liga`;
}

export function isGoalMet(targetRank: number | null, leagueRank: number | null) {
  return targetRank === null || (leagueRank !== null && leagueRank <= targetRank);
}

// ---------------------------------------------------------------------------
// Season sponsors (after the four prestige tiers)
// ---------------------------------------------------------------------------

export type SeasonSponsorId = "solid" | "performance" | "champion";
export type SeasonSponsorOption = {
  id: SeasonSponsorId;
  name: string;
  /** Paid when signing. */
  upfront: number;
  /** Paid at season end if the target is met. */
  bonus: number;
  targetRank: number | null;
};

export function getSeasonSponsorOptions(leagueSize: number): SeasonSponsorOption[] {
  return [
    { id: "solid", name: "Nordlicht Energie", upfront: 15 * MILLION, bonus: 0, targetRank: null },
    { id: "performance", name: "Velora Mobil", upfront: 10 * MILLION, bonus: 15 * MILLION, targetRank: Math.max(1, Math.floor(leagueSize / 2)) },
    { id: "champion", name: "Kronberg Uhren", upfront: 0, bonus: 40 * MILLION, targetRank: 1 },
  ];
}

// ---------------------------------------------------------------------------
// Contracts of the stars
// ---------------------------------------------------------------------------

export const CONTRACT_MIN_STARS = 4;
export const CONTRACT_SEASONS = 3;

export function needsStarContract(stars: number) {
  return Math.trunc(stars) >= CONTRACT_MIN_STARS;
}

/** Last season covered by a contract signed for `seasonNumber`. */
export function getContractEnd(seasonNumber: number) {
  return seasonNumber + CONTRACT_SEASONS - 1;
}

/** `pending`: ran out, the manager has to decide. `last_season`: decision comes in the next break. */
export function getContractState(params: { stars: number; endsSeason: number | null | undefined; seasonNumber: number }) {
  if (!needsStarContract(params.stars) || params.endsSeason == null) return "none" as const;
  if (params.endsSeason < params.seasonNumber) return "pending" as const;
  return params.endsSeason === params.seasonNumber ? ("last_season" as const) : ("running" as const);
}

export function isContractPending(stars: number, endsSeason: number | null | undefined, seasonNumber: number) {
  return getContractState({ stars, endsSeason, seasonNumber }) === "pending";
}

/** Every further renewal in the same break costs the basic price more (1x, 2x, 3x), so nobody can keep all stars. */
export const RENEWAL_SURCHARGE = 1;

export function getRenewalCost(stars: number, renewalsThisBreak = 0) {
  const whole = Math.trunc(stars);
  if (whole < CONTRACT_MIN_STARS) return 0;
  const base = whole >= 6 ? 70 : whole === 5 ? 40 : 20;
  return Math.round(base * (1 + RENEWAL_SURCHARGE * renewalsThisBreak)) * MILLION;
}

/** What the old club gets when its released star is sold. */
export function getReleaseShare(price: number) {
  return Math.floor(price / 2);
}

export type SealedBid = { clubId: string; amount: number };
export type BidderState = { money: number; squadSize: number; strength: number };

/**
 * The highest bid that the club can still pay and has room for. Equal bids go to
 * the weaker squad. `null`: nobody gets the player.
 */
export function pickWinningBid(params: {
  bids: SealedBid[];
  minimumBid: number;
  maxSquadSize: number;
  stateOf: (clubId: string) => BidderState;
}): SealedBid | null {
  const valid = params.bids.filter((bid) => {
    const state = params.stateOf(bid.clubId);
    return bid.amount > 0 && bid.amount >= params.minimumBid && bid.amount <= state.money && state.squadSize < params.maxSquadSize;
  });
  valid.sort(
    (a, b) => b.amount - a.amount || params.stateOf(a.clubId).strength - params.stateOf(b.clubId).strength || a.clubId.localeCompare(b.clubId),
  );
  return valid[0] ?? null;
}

export type BidCheck = { ok: true } | { ok: false; reason: string };

/** A club answers all open listings at once: an amount from the minimum bid on, or 0 to pass. */
export function checkBidSubmission(params: {
  listings: Array<{ id: string; minimumBid: number }>;
  bids: Record<string, number>;
  money: number;
}): BidCheck {
  let total = 0;
  for (const listing of params.listings) {
    const amount = params.bids[listing.id];
    if (amount === undefined) return { ok: false, reason: "Bitte entscheide dich bei jedem Spieler: Gebot oder passen." };
    if (!Number.isInteger(amount) || amount < 0) return { ok: false, reason: "Ein Gebot ist ungültig." };
    if (amount > 0 && amount < listing.minimumBid) return { ok: false, reason: "Ein Gebot liegt unter dem Mindestgebot." };
    total += amount;
  }
  if (total > params.money) return { ok: false, reason: "Deine Gebote sind zusammen höher als dein Kontostand." };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Pick one of three: academy talents and scouting orders
// ---------------------------------------------------------------------------

export const CHOICE_COUNT = 3;

/** Chance for a maximum of 4, 5 and 6 stars per academy level. */
export const NLZ_MAX_STAR_CHANCES: Record<number, [number, number, number]> = {
  1: [0.5, 0.4, 0.1],
  2: [0.25, 0.5, 0.25],
  3: [0.1, 0.5, 0.4],
};

/** The lower the ceiling, the further the talent already is. */
const NLZ_START_STARS: Record<number, number> = { 4: 3, 5: 2, 6: 1 };

export type YouthSeed = ReturnType<typeof buildYouthPlayerSeed>;

export function rollNlzMaxStars(academyLevel: number, random: () => number = Math.random) {
  const chances = NLZ_MAX_STAR_CHANCES[Math.min(Math.max(Math.trunc(academyLevel), 1), 3)];
  const roll = random();
  return roll < chances[0] ? 4 : roll < chances[0] + chances[1] ? 5 : 6;
}

/** Three talents for different positions. */
export function buildNlzCandidates(academyLevel: number, random: () => number = Math.random): YouthSeed[] {
  const positions = ["GK", "DEF", "MID", "ATT"] as const;
  const skipped = Math.floor(random() * positions.length);
  return positions
    .filter((_, index) => index !== skipped)
    .map((position) => {
      const maxStars = rollNlzMaxStars(academyLevel, random);
      return buildYouthPlayerSeed(random, { position, baseStars: NLZ_START_STARS[maxStars], maxStars });
    });
}

export const SCOUTING_ORDER_FEES = [30 * MILLION, 60 * MILLION, 90 * MILLION] as const;
export const SCOUTING_ORDER_POSITIONS = ["GK", "DEF", "MID", "ATT"] as const;
export type ScoutingOrderPosition = (typeof SCOUTING_ORDER_POSITIONS)[number];
export const SCOUTING_ORDER_POTENTIALS = [4, 5] as const;

/** Fee of the next order this season; `null` once the scouts have no time left. */
export function getScoutingOrderFee(ordersThisSeason: number): number | null {
  return SCOUTING_ORDER_FEES[ordersThisSeason] ?? null;
}

export function matchesScoutingOrder(
  player: { position?: string | null; eligible_positions?: string[] | null; skill_max?: number | string | null },
  order: { position: string; minPotential: number },
) {
  const positions = player.eligible_positions?.length ? player.eligible_positions : [player.position];
  return positions.includes(order.position) && Number(player.skill_max ?? 0) >= order.minPotential;
}

// ---------------------------------------------------------------------------
// Team talk before the last third
// ---------------------------------------------------------------------------

export type TeamTalkId = "offensive" | "compact" | "all_in";
export const TEAM_TALKS: Array<{ id: TeamTalkId; label: string; beats: TeamTalkId; bonus: number; description: string }> = [
  { id: "offensive", label: "Offensiv", beats: "compact", bonus: 2, description: "Knackt „Kompakt“: +2 im letzten Drittel." },
  { id: "compact", label: "Kompakt", beats: "all_in", bonus: 3, description: "Kontert „Alles nach vorn“: +3 im letzten Drittel." },
  { id: "all_in", label: "Alles nach vorn", beats: "offensive", bonus: 3, description: "Überrennt „Offensiv“: +3, wird aber von „Kompakt“ ausgekontert." },
];

export function isTeamTalk(value: unknown): value is TeamTalkId {
  return TEAM_TALKS.some((talk) => talk.id === value);
}

export function getTeamTalkLabel(id: string | null | undefined) {
  return TEAM_TALKS.find((talk) => talk.id === id)?.label ?? "Keine Ansprache";
}

/** Which side gains strength in the last third. Same talk, or a missing one: nobody. */
export function resolveTeamTalks(home: string | null | undefined, away: string | null | undefined): { side: "home" | "away"; bonus: number } | null {
  const homeTalk = TEAM_TALKS.find((talk) => talk.id === home);
  const awayTalk = TEAM_TALKS.find((talk) => talk.id === away);
  if (!homeTalk || !awayTalk) return null;
  if (homeTalk.beats === awayTalk.id) return { side: "home", bonus: homeTalk.bonus };
  if (awayTalk.beats === homeTalk.id) return { side: "away", bonus: awayTalk.bonus };
  return null;
}

/** The talk as a zone modifier for the zone that side plays in the last third. */
export function buildTalkModifiers(
  home: string | null | undefined,
  away: string | null | undefined,
  zones: { homeZone: TacticalZone; awayZone: TacticalZone },
) {
  const result = resolveTeamTalks(home, away);
  if (!result) return [];
  const zone = result.side === "home" ? zones.homeZone : zones.awayZone;
  return [{ zone, delta: result.bonus, for: result.side, source_club_game_changer_id: "team_talk" }];
}

// ---------------------------------------------------------------------------
// Derbys
// ---------------------------------------------------------------------------

export const DERBY_WIN_PRESTIGE = 2;

export type ManagerDuel = { season: number; homeClubId: string; awayClubId: string; homeScore: number; awayScore: number };

/** Each club's rival: the opponent with the closest record in the seasons before; more duels break a tie. */
export function getRivals(clubIds: string[], duels: ManagerDuel[], seasonNumber: number): Map<string, string> {
  const rivals = new Map<string, string>();
  const past = duels.filter((duel) => duel.season < seasonNumber);
  for (const clubId of clubIds) {
    const records = clubIds
      .filter((other) => other !== clubId)
      .map((other) => {
        const own = past.filter(
          (duel) => (duel.homeClubId === clubId && duel.awayClubId === other) || (duel.homeClubId === other && duel.awayClubId === clubId),
        );
        const balance = own.reduce((sum, duel) => {
          const diff = Math.sign(duel.homeScore - duel.awayScore);
          return sum + (duel.homeClubId === clubId ? diff : -diff);
        }, 0);
        return { other, duels: own.length, gap: Math.abs(balance) };
      })
      .filter((record) => record.duels > 0)
      .sort((a, b) => a.gap - b.gap || b.duels - a.duels || a.other.localeCompare(b.other));
    if (records[0]) rivals.set(clubId, records[0].other);
  }
  return rivals;
}

// ---------------------------------------------------------------------------
// Superclub Zeitung
// ---------------------------------------------------------------------------

export type ChronicleMatch = { homeName: string; awayName: string; homeHuman: boolean; awayHuman: boolean; homeThirds: number; awayThirds: number };
export type ChronicleTransfer = { playerName: string; fromName: string | null; toName: string; price: number };
export type ChroniclePlayer = { name: string; clubName: string; position: string | null; stars: number; starsGained: number };
export type SeasonChronicle = {
  season_number: number;
  headline: string;
  subline: string;
  champion: string;
  champion_is_manager: boolean;
  best_manager: string | null;
  table: Array<{ rank: number; name: string; points: number; human: boolean }>;
  player_of_season: ChroniclePlayer | null;
  transfer_of_season: ChronicleTransfer | null;
  embarrassment: { loser: string; winner: string; score: string } | null;
};

function formatThirds(value: number) {
  return String(value).replace(".", ",");
}

export function buildSeasonChronicle(input: {
  seasonNumber: number;
  table: Array<{ rank: number; name: string; points: number; human: boolean }>;
  bestManager: string | null;
  players: ChroniclePlayer[];
  transfers: ChronicleTransfer[];
  matches: ChronicleMatch[];
}): SeasonChronicle {
  const table = [...input.table].sort((a, b) => a.rank - b.rank);
  const champion = table[0];
  const runnerUp = table[1];
  const lead = champion && runnerUp ? champion.points - runnerUp.points : 0;

  const player = [...input.players].sort(
    (a, b) => b.stars + b.starsGained * 1.5 - (a.stars + a.starsGained * 1.5) || b.stars - a.stars || a.name.localeCompare(b.name),
  )[0];
  const transfer = [...input.transfers].filter((item) => item.price > 0).sort((a, b) => b.price - a.price || a.playerName.localeCompare(b.playerName))[0];

  // Only managers can embarrass themselves; losing to a CPU team counts more.
  const defeats = input.matches
    .map((match) => {
      const homeLost = match.homeThirds < match.awayThirds;
      if (match.homeThirds === match.awayThirds || !(homeLost ? match.homeHuman : match.awayHuman)) return null;
      const margin = Math.abs(match.homeThirds - match.awayThirds);
      return {
        loser: homeLost ? match.homeName : match.awayName,
        winner: homeLost ? match.awayName : match.homeName,
        score: `${formatThirds(match.homeThirds)}:${formatThirds(match.awayThirds)}`,
        weight: margin + ((homeLost ? match.awayHuman : match.homeHuman) ? 0 : 0.6),
      };
    })
    .filter((defeat): defeat is NonNullable<typeof defeat> => defeat !== null)
    .sort((a, b) => b.weight - a.weight || a.loser.localeCompare(b.loser));

  const championName = champion?.name ?? "Niemand";
  const headline = !champion?.human
    ? `${championName} schnappt allen Managern den Titel weg!`
    : lead >= 4
      ? `${championName} marschiert zum Titel!`
      : lead === 0
        ? `Herzschlagfinale: ${championName} ist Meister!`
        : `${championName} ist Meister!`;
  const subline = runnerUp
    ? lead === 0
      ? `Punktgleich mit ${runnerUp.name}, entschieden durch die gewonnenen Drittel.`
      : `${lead} ${lead === 1 ? "Punkt" : "Punkte"} Vorsprung auf ${runnerUp.name}.`
    : "";

  return {
    season_number: input.seasonNumber,
    headline,
    subline,
    champion: championName,
    champion_is_manager: champion?.human ?? false,
    best_manager: input.bestManager,
    table,
    player_of_season: player ?? null,
    transfer_of_season: transfer ?? null,
    embarrassment: defeats[0] ? { loser: defeats[0].loser, winner: defeats[0].winner, score: defeats[0].score } : null,
  };
}
