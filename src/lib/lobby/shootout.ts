/**
 * Penalty shootout for drawn cup matches. Both sides secretly choose five
 * corners to shoot at and five corners for their keeper. A wrong guess by the
 * keeper is a goal; a right one becomes a duel of stars plus one die each.
 */

export const SHOOTOUT_KICKS = 5;
/** Safety stop: after this many rounds a toss decides who converts. */
const MAX_ROUNDS = 30;

/** Always seen from the player taking the kick. */
export type ShootoutCorner = "left" | "center" | "right";
export const SHOOTOUT_CORNERS: Array<{ id: ShootoutCorner; label: string }> = [
  { id: "left", label: "Links" },
  { id: "center", label: "Mitte" },
  { id: "right", label: "Rechts" },
];

export type ShootoutPlayer = { name: string; stars: number };
export type ShootoutTeam = { keeper: ShootoutPlayer; shooters: ShootoutPlayer[] };
export type ShootoutPicks = { shots: ShootoutCorner[]; dives: ShootoutCorner[] };
export type ShootoutSide = "home" | "away";

export type ShootoutKick = {
  round: number;
  side: ShootoutSide;
  shooter: ShootoutPlayer;
  keeper: ShootoutPlayer;
  shot: ShootoutCorner;
  dive: ShootoutCorner;
  /** Dice of the duel; null when the keeper chose the wrong corner. */
  duel: { shooter_die: number; keeper_die: number } | null;
  goal: boolean;
};

export type ShootoutResult = {
  kicks: ShootoutKick[];
  home_goals: number;
  away_goals: number;
  winner: ShootoutSide;
};

/** What waits on the fixture (`partial_result.shootout`) until both sides have chosen. */
export type StoredShootout = {
  home: ShootoutTeam;
  away: ShootoutTeam;
  picks: { home: ShootoutPicks | null; away: ShootoutPicks | null };
};

/** The same for the browser: who has chosen, but never what. */
export type PublicShootout = { home: ShootoutTeam; away: ShootoutTeam; home_ready: boolean; away_ready: boolean };

function isCorner(value: unknown): value is ShootoutCorner {
  return SHOOTOUT_CORNERS.some((corner) => corner.id === value);
}

/** Checks the submitted corners; null unless there are exactly five shots and five dives. */
export function parseShootoutPicks(shots: unknown[], dives: unknown[]): ShootoutPicks | null {
  if (shots.length !== SHOOTOUT_KICKS || dives.length !== SHOOTOUT_KICKS) return null;
  return shots.every(isCorner) && dives.every(isCorner) ? { shots, dives } : null;
}

function randomCorner(random: () => number): ShootoutCorner {
  return SHOOTOUT_CORNERS[Math.min(2, Math.floor(random() * 3))].id;
}

export function randomShootoutPicks(random: () => number = Math.random): ShootoutPicks {
  const five = () => Array.from({ length: SHOOTOUT_KICKS }, () => randomCorner(random));
  return { shots: five(), dives: five() };
}

/** The best outfield starters shoot first; the lineup's goalkeeper stands in goal. */
export function buildHumanShootoutTeam(
  starters: Array<{ current_stars: number; current_zone: string; display_name?: string | null }>,
): ShootoutTeam {
  const toPlayer = (row: (typeof starters)[number]) => ({ name: row.display_name || "Spieler", stars: Number(row.current_stars) || 0 });
  const keeper = starters.find((row) => row.current_zone === "GK");
  const shooters = starters
    .filter((row) => ["ATT", "MID", "DEF"].includes(row.current_zone))
    .map(toPlayer)
    .sort((a, b) => b.stars - a.stars);
  return {
    keeper: keeper ? toPlayer(keeper) : { name: "Ersatztorwart", stars: 0 },
    shooters: shooters.length ? shooters : [{ name: "Ersatzspieler", stars: 0 }],
  };
}

/** CPU teams have no players, so everyone gets the team's average strength per position. */
export function buildCpuShootoutTeam(powers: { ATT: number; DEF: number; MID: number }): ShootoutTeam {
  const stars = Math.max(1, Math.min(6, Math.round((powers.ATT + powers.DEF + powers.MID) / 11)));
  return {
    keeper: { name: "Torwart", stars },
    shooters: Array.from({ length: 10 }, (_, index) => ({ name: `Schütze ${index + 1}`, stars })),
  };
}

/** Plays the shootout. It stops as soon as one side cannot be caught any more. */
export function playShootout(
  teams: Record<ShootoutSide, ShootoutTeam>,
  picks: Record<ShootoutSide, ShootoutPicks>,
  random: () => number = Math.random,
): ShootoutResult {
  const rollDie = () => Math.min(6, Math.floor(random() * 6) + 1);
  const goals = { home: 0, away: 0 };
  const taken = { home: 0, away: 0 };
  const kicks: ShootoutKick[] = [];

  const kick = (side: ShootoutSide, round: number) => {
    const other = side === "home" ? "away" : "home";
    const shooters = teams[side].shooters;
    const shooter = shooters[(round - 1) % shooters.length];
    const keeper = teams[other].keeper;
    // Sudden death: nobody could plan these corners.
    const shot = picks[side].shots[round - 1] ?? randomCorner(random);
    const dive = picks[other].dives[round - 1] ?? randomCorner(random);
    const duel = shot === dive ? { shooter_die: rollDie(), keeper_die: rollDie() } : null;
    // A tied duel goes to the keeper, who read the corner.
    const goal = duel === null || shooter.stars + duel.shooter_die > keeper.stars + duel.keeper_die;
    kicks.push({ round, side, shooter, keeper, shot, dive, duel, goal });
    taken[side] += 1;
    if (goal) goals[side] += 1;
  };
  const decided = () => {
    const left = (side: ShootoutSide) => Math.max(0, SHOOTOUT_KICKS - taken[side]);
    return goals.home > goals.away + left("away") || goals.away > goals.home + left("home");
  };

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    kick("home", round);
    if (round <= SHOOTOUT_KICKS && decided()) break;
    kick("away", round);
    if (decided()) break;
  }

  const winner: ShootoutSide = goals.home === goals.away ? (random() < 0.5 ? "home" : "away") : goals.home > goals.away ? "home" : "away";
  if (goals.home === goals.away) goals[winner] += 1;
  return { kicks, home_goals: goals.home, away_goals: goals.away, winner };
}

function readShootout(value: Record<string, unknown> | null | undefined) {
  const shootout = value?.shootout;
  return shootout && typeof shootout === "object" ? shootout : null;
}

export function getStoredShootout(partialResult: Record<string, unknown> | null | undefined): StoredShootout | null {
  const shootout = readShootout(partialResult);
  return shootout && "picks" in shootout ? (shootout as StoredShootout) : null;
}

export function getPublicShootout(partialResult: Record<string, unknown> | null | undefined): PublicShootout | null {
  const shootout = readShootout(partialResult);
  return shootout && "home_ready" in shootout ? (shootout as PublicShootout) : null;
}

/** The played shootout of a finished match. */
export function getShootoutResult(result: Record<string, unknown> | null | undefined): ShootoutResult | null {
  const shootout = readShootout(result);
  return shootout && "kicks" in shootout ? (shootout as ShootoutResult) : null;
}

/** Removes the secret corners before a fixture goes to any browser. */
export function toPublicPartialResult(partialResult: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!partialResult) return null;
  const stored = getStoredShootout(partialResult);
  if (!stored) return partialResult;
  const shootout: PublicShootout = {
    home: stored.home,
    away: stored.away,
    home_ready: stored.picks.home !== null,
    away_ready: stored.picks.away !== null,
  };
  return { ...partialResult, shootout };
}
