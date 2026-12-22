import { getTotalSkillValue, type PlayerCardData, type PlayerCardPosition } from "@/types/player-card";
import type { LineupPowerPlayer } from "@/lib/lobby/lineup-power";
import { applyPositionPenalty, getPositionPenalty } from "@/lib/lobby/position-penalty";

export const DEFAULT_GIVEN_KEEPER_ID = "default-given-gk";

export type LineupAssignmentCard = PlayerCardData & {
  injured?: boolean;
  unavailable?: boolean;
  lockedDefault?: boolean;
  sourceZone?: string;
  lineupSlot?: number | null;
};

export type FormationSlot = {
  id: string;
  label: string;
  required: boolean;
  zone: PlayerCardPosition;
  x: number;
  y: number;
};

export function isLineupPlayerBlocked(
  player?: Pick<LineupAssignmentCard, "injured" | "lockedDefault" | "unavailable">,
) {
  return Boolean(player?.injured || player?.unavailable || player?.lockedDefault);
}

export function isLineupPlayerAssignable(
  player?: Pick<LineupAssignmentCard, "injured" | "unavailable">,
) {
  return Boolean(player && !player.injured && !player.unavailable);
}

export function isLineupPlayerActive(
  player?: Pick<LineupAssignmentCard, "injured" | "unavailable" | "lockedDefault">,
) {
  return Boolean(player && !player.injured && !player.unavailable);
}

export function hasFitGoalkeeper(cards: LineupAssignmentCard[]) {
  return cards.some((card) => card.positions.includes("GK") && isLineupPlayerAssignable(card));
}

export function createDefaultGivenKeeperCard(): LineupAssignmentCard {
  return {
    ageGroup: "prime",
    cardStyle: { tier: "standard", theme: "dark" },
    chemistry: { left: false, right: false, symbol: "star" },
    id: DEFAULT_GIVEN_KEEPER_ID,
    lockedDefault: true,
    market: { currency: "M", scoutingFee: 0, transferFee: 0 },
    name: "Given",
    position: "GK",
    positions: ["GK"],
    role: "Default Torhüter",
    skill: { current: 1, max: 1, potential: 1 },
    sourceZone: "GK",
  };
}

export function createDefaultGivenKeeperPowerPlayer(): LineupPowerPlayer {
  return {
    id: DEFAULT_GIVEN_KEEPER_ID,
    chemistry_left: false,
    chemistry_right: false,
    current_stars: 1,
    current_zone: "GK",
    position: "GK",
    positions: ["GK"],
  };
}

export type SquadGoalkeeperCheckPlayer = {
  injured?: boolean | null;
  player?: {
    eligible_positions?: string[] | null;
    position?: string | null;
  } | null;
};

export function hasGoalkeeperInLineup(players: Array<{ current_zone: string; injured?: boolean | null }>) {
  return players.some((player) => !player.injured && player.current_zone === "GK");
}

export function hasFitGoalkeeperInSquad(players: SquadGoalkeeperCheckPlayer[]) {
  return players.some((row) => {
    if (row.injured) {
      return false;
    }

    const positions = row.player?.eligible_positions?.length
      ? row.player.eligible_positions
      : row.player?.position
        ? [row.player.position]
        : [];

    return positions.includes("GK");
  });
}

export function shouldUseDefaultGivenKeeper(params: {
  lineupPlayers: Array<{ current_zone: string; injured?: boolean | null }>;
  squadPlayers: SquadGoalkeeperCheckPlayer[];
}) {
  if (hasGoalkeeperInLineup(params.lineupPlayers)) {
    return false;
  }

  return !hasFitGoalkeeperInSquad(params.squadPlayers);
}

export function applyDefaultGivenKeeperToLineupPowerPlayers(
  lineupPlayers: LineupPowerPlayer[],
  squadPlayers: SquadGoalkeeperCheckPlayer[],
) {
  if (!shouldUseDefaultGivenKeeper({ lineupPlayers, squadPlayers })) {
    return lineupPlayers;
  }

  return [...lineupPlayers, createDefaultGivenKeeperPowerPlayer()];
}

export function ensureDefaultKeeper(cards: LineupAssignmentCard[]) {
  if (hasFitGoalkeeper(cards)) {
    return cards;
  }

  return [createDefaultGivenKeeperCard(), ...cards];
}

function normalizeZone(value: string | undefined): PlayerCardPosition | "bench" | null {
  if (value === "GK" || value === "DEF" || value === "MID" || value === "ATT" || value === "bench") {
    return value;
  }

  return null;
}

export function getSlotIdsByZone(slots: FormationSlot[]) {
  const initial: Record<PlayerCardPosition, string[]> = { ATT: [], DEF: [], GK: [], MID: [] };

  return slots.reduce(
    (groups, slot) => {
      groups[slot.zone].push(slot.id);
      return groups;
    },
    initial,
  );
}

function assignCard(
  card: LineupAssignmentCard,
  zone: PlayerCardPosition,
  assignments: Record<string, string>,
  used: Set<string>,
  slotIdsByZone: Record<PlayerCardPosition, string[]>,
  options: { ignorePositionCheck?: boolean } = {},
) {
  const slots = slotIdsByZone[zone] ?? [];

  if (!isLineupPlayerAssignable(card)) {
    return;
  }

  for (const slotId of slots) {
    if (assignments[slotId]) {
      continue;
    }

    if (!options.ignorePositionCheck && !card.positions.includes(zone)) {
      continue;
    }

    assignments[slotId] = card.id;
    used.add(card.id);
    return;
  }
}

export function buildInitialAssignments(
  cards: LineupAssignmentCard[],
  formationSlots: FormationSlot[],
  fillRemaining: boolean,
) {
  const assignments: Record<string, string> = {};
  const used = new Set<string>();
  const orderedCards = [...cards].sort((a, b) => Number(a.lineupSlot ?? 999) - Number(b.lineupSlot ?? 999));
  const slotIdsByZone = getSlotIdsByZone(formationSlots);

  for (const card of orderedCards) {
    const preferredZone = normalizeZone(card.sourceZone);
    if (!preferredZone || preferredZone === "bench") {
      continue;
    }

    assignCard(card, preferredZone, assignments, used, slotIdsByZone, { ignorePositionCheck: true });
  }

  if (fillRemaining) {
    for (const card of orderedCards) {
      if (used.has(card.id)) {
        continue;
      }

      const primaryZone = card.positions[0];
      if (primaryZone) {
        assignCard(card, primaryZone, assignments, used, slotIdsByZone);
      }
    }
  }

  return assignments;
}

export function stripUnavailableAssignments(
  assignments: Record<string, string>,
  cardById: Map<string, LineupAssignmentCard>,
) {
  const next: Record<string, string> = {};

  for (const [slotId, playerId] of Object.entries(assignments)) {
    const card = cardById.get(playerId);
    if (card && isLineupPlayerAssignable(card)) {
      next[slotId] = playerId;
    }
  }

  return next;
}

export function ensureGoalkeeperAssigned(
  assignments: Record<string, string>,
  cards: LineupAssignmentCard[],
  formationSlots: FormationSlot[],
) {
  const goalkeeperSlot = formationSlots.find((slot) => slot.zone === "GK");
  if (!goalkeeperSlot) {
    return assignments;
  }

  const pool = ensureDefaultKeeper(cards);
  const cardById = new Map(pool.map((card) => [card.id, card]));
  const next = { ...assignments };
  const currentPlayerId = next[goalkeeperSlot.id];
  const currentPlayer = currentPlayerId ? cardById.get(currentPlayerId) : undefined;

  if (currentPlayer && isLineupPlayerActive(currentPlayer) && currentPlayer.positions.includes("GK")) {
    return next;
  }

  if (currentPlayerId) {
    delete next[goalkeeperSlot.id];
  }

  for (const card of pool) {
    if (!isLineupPlayerAssignable(card) || !card.positions.includes("GK")) {
      continue;
    }

    next[goalkeeperSlot.id] = card.id;
    return next;
  }

  return next;
}

export function rebuildLineupAssignments(
  cards: LineupAssignmentCard[],
  formationSlots: FormationSlot[],
  fillRemaining: boolean,
) {
  const pool = ensureDefaultKeeper(cards);
  const assignments = buildInitialAssignments(pool, formationSlots, fillRemaining);
  return ensureGoalkeeperAssigned(assignments, pool, formationSlots);
}

export function getFormationCounts(
  assignments: Record<string, string>,
  playerById: Map<string, LineupAssignmentCard>,
  formationSlots: FormationSlot[],
) {
  return formationSlots.reduce(
    (counts, slot) => {
      const player = playerById.get(assignments[slot.id] ?? "");
      if (player && isLineupPlayerActive(player)) {
        counts[slot.zone] += 1;
      }
      return counts;
    },
    { ATT: 0, DEF: 0, GK: 0, MID: 0 } satisfies Record<PlayerCardPosition, number>,
  );
}

/** Same key = same players in the same order per zone. Expects the players in slot order. */
export function getLineupOrderKey(players: Array<{ id: string; zone: string }>) {
  return ["GK", "DEF", "MID", "ATT"]
    .map((zone) => players.filter((player) => player.zone === zone).map((player) => player.id).join(","))
    .join("|");
}

export type LineupBonuses = {
  captainId?: string | null;
  /** Extra stars the captain brings when in the lineup. */
  captainBoost?: number;
  /** Stars per chemistry link (staff can raise it). */
  chemistryMultiplier?: number;
};

/**
 * The strongest lineup for this formation, counted like the match does: stars minus
 * position penalty, plus chemistry links and the captain boost. Staff zone bonuses
 * are the same for every lineup and therefore left out.
 */
export function buildBestAssignments(
  cards: LineupAssignmentCard[],
  formationSlots: FormationSlot[],
  bonuses: LineupBonuses = {},
) {
  const pool = ensureDefaultKeeper(cards);
  return improveAssignments(buildStrongestFirstAssignments(pool, formationSlots), pool, formationSlots, bonuses);
}

/** Start for the search: main positions first, then secondary ones, then anyone left. */
function buildStrongestFirstAssignments(pool: LineupAssignmentCard[], formationSlots: FormationSlot[]) {
  const assignments: Record<string, string> = {};
  const used = new Set<string>();
  const slotIdsByZone = getSlotIdsByZone(formationSlots);
  const strongestFirst = pool
    .filter((card) => isLineupPlayerAssignable(card))
    .sort((a, b) => Number(b.skill?.current ?? 0) - Number(a.skill?.current ?? 0));

  for (const card of strongestFirst) {
    const primaryZone = card.positions[0];
    if (primaryZone) {
      assignCard(card, primaryZone, assignments, used, slotIdsByZone);
    }
  }
  for (const card of strongestFirst) {
    for (const zone of card.positions.slice(1)) {
      if (used.has(card.id)) {
        break;
      }
      assignCard(card, zone, assignments, used, slotIdsByZone);
    }
  }

  // Still open field slots: strongest remaining players out of position (the
  // match applies the usual position penalty), so the lineup is always playable.
  for (const zone of ["DEF", "MID", "ATT"] as const) {
    for (const card of strongestFirst) {
      if (!used.has(card.id) && !card.lockedDefault && !card.positions.includes("GK")) {
        assignCard(card, zone, assignments, used, slotIdsByZone, { ignorePositionCheck: true });
      }
    }
  }

  return ensureGoalkeeperAssigned(assignments, pool, formationSlots);
}

const RANDOM_STARTS = 12;

/**
 * Local search: swaps one or two players at a time (slot with slot or bench) until the
 * lineup gets no stronger. Links need two matching neighbours, so single swaps are not
 * enough. A few shuffled starts avoid dead ends; the shuffle is seeded, so the same
 * squad always gives the same lineup.
 */
function improveAssignments(
  start: Record<string, string>,
  pool: LineupAssignmentCard[],
  formationSlots: FormationSlot[],
  bonuses: LineupBonuses,
) {
  const cards = pool.filter((card) => isLineupPlayerAssignable(card));
  const indexById = new Map(cards.map((card, index) => [card.id, index]));
  const zones = (["ATT", "MID", "DEF"] as const).map((zone) =>
    formationSlots.filter((slot) => slot.zone === zone).sort((a, b) => a.x - b.x),
  );
  const keeperSlot = formationSlots.find((slot) => slot.zone === "GK");
  const slots = [...zones.flat(), ...(keeperSlot ? [keeperSlot] : [])];
  const slotIndex = new Map(slots.map((slot, index) => [slot.id, index]));

  // Neighbours that can link: [left slot, right slot].
  const linkPairs: Array<[number, number]> = zones.flatMap((row) =>
    row.slice(1).map((slot, index): [number, number] => [slotIndex.get(row[index].id)!, slotIndex.get(slot.id)!]),
  );
  if (keeperSlot) {
    const defenders = zones[2];
    const nearest = (side: FormationSlot[]) => side.sort((a, b) => Math.abs(a.x - keeperSlot.x) - Math.abs(b.x - keeperSlot.x))[0];
    const left = nearest(defenders.filter((slot) => slot.x < keeperSlot.x));
    const right = nearest(defenders.filter((slot) => slot.x > keeperSlot.x));
    if (left) linkPairs.push([slotIndex.get(left.id)!, slotIndex.get(keeperSlot.id)!]);
    if (right) linkPairs.push([slotIndex.get(keeperSlot.id)!, slotIndex.get(right.id)!]);
  }

  const values = slots.map((slot) =>
    cards.map((card) => {
      const isKeeper = card.positions.includes("GK");
      if (slot.zone === "GK" ? !isKeeper : isKeeper && !card.positions.includes(slot.zone)) return -Infinity;
      const penalty = getPositionPenalty(card.positions.length ? card.positions : ["MID"], slot.zone);
      const captain = card.id === bonuses.captainId ? Math.trunc(Number(bonuses.captainBoost ?? 0)) : 0;
      return applyPositionPenalty(getTotalSkillValue(card), penalty) + captain;
    }),
  );
  const linkValue = bonuses.chemistryMultiplier ?? 1;
  // `order` holds the slots first, then the bench; -1 is an empty slot.
  const score = (order: number[]) => {
    let total = 0;
    for (let index = 0; index < slots.length; index += 1) {
      if (order[index] >= 0) total += values[index][order[index]];
    }
    for (const [left, right] of linkPairs) {
      if (order[left] >= 0 && order[right] >= 0 && cards[order[left]].chemistry.right && cards[order[right]].chemistry.left) {
        total += linkValue;
      }
    }
    return total;
  };
  const swap = (order: number[], a: number, b: number) => {
    [order[a], order[b]] = [order[b], order[a]];
  };

  const climb = (order: number[]) => {
    let best = score(order);
    const improveOnce = () => {
      for (let a = 0; a < slots.length; a += 1) {
        for (let b = a + 1; b < order.length; b += 1) {
          swap(order, a, b);
          const next = score(order);
          if (next > best) {
            best = next;
            return true;
          }
          swap(order, a, b);
        }
      }
      for (let a = 0; a < slots.length; a += 1) {
        for (let b = a + 1; b < order.length; b += 1) {
          if (values[a][order[b]] === -Infinity) continue;
          swap(order, a, b);
          for (let c = a + 1; c < slots.length; c += 1) {
            for (let d = c + 1; d < order.length; d += 1) {
              swap(order, c, d);
              const next = score(order);
              if (next > best) {
                best = next;
                return true;
              }
              swap(order, c, d);
            }
          }
          swap(order, a, b);
        }
      }
      return false;
    };
    while (improveOnce());
    return best;
  };

  const startOrder = slots.map((slot) => indexById.get(start[slot.id] ?? "") ?? -1);
  const placed = new Set(startOrder);
  startOrder.push(...cards.map((_, index) => index).filter((index) => !placed.has(index)));

  let bestOrder = [...startOrder];
  let bestScore = climb(bestOrder);
  let seed = 1;
  const random = (limit: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % limit;
  };
  for (let attempt = 0; attempt < RANDOM_STARTS; attempt += 1) {
    const order = [...startOrder];
    for (let step = 0; step < 12; step += 1) {
      const a = random(slots.length);
      const b = random(order.length);
      swap(order, a, b);
      if (score(order) === -Infinity) swap(order, a, b);
    }
    const result = climb(order);
    if (result > bestScore) {
      bestScore = result;
      bestOrder = order;
    }
  }

  return Object.fromEntries(slots.flatMap((slot, index) => (bestOrder[index] >= 0 ? [[slot.id, cards[bestOrder[index]].id]] : [])));
}
