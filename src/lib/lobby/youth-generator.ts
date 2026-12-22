import { computeCatalogPlayerMarketValues } from "@/lib/lobby/player-market";
import type { PlayerArchetype } from "@/lib/lobby/types";

const YOUTH_FIRST_NAMES = [
  "Liam",
  "Noah",
  "Finn",
  "Elias",
  "Jonas",
  "Luca",
  "Milan",
  "Emil",
  "Theo",
  "Ben",
  "Max",
  "Leon",
  "Felix",
  "Paul",
  "Tim",
];

const YOUTH_LAST_NAMES = [
  "Keller",
  "Brandt",
  "Sommer",
  "Weber",
  "Hartmann",
  "Krüger",
  "Vogel",
  "Bauer",
  "Lehmann",
  "Schmidt",
  "Wolf",
  "Fischer",
];

const YOUTH_POSITIONS = ["GK", "DEF", "MID", "ATT"] as const;

const ARCHETYPES: PlayerArchetype[] = ["alpha", "beta", "gamma"];

function pickRandom<T>(items: readonly T[], random = Math.random): T {
  return items[Math.floor(random() * items.length)]!;
}

/** Gleichverteilung wie Draft-Pool: keine, links, rechts oder beide Chemistry-Seiten. */
export function rollYouthPlayerChemistry(random = Math.random) {
  const roll = Math.floor(random() * 4);

  return {
    chemistry_left: roll === 1 || roll === 3,
    chemistry_right: roll === 2 || roll === 3,
  };
}

/** Classic talents start with one star and can reach six; Superclub 2.0 passes its own profile. */
export function buildYouthPlayerSeed(
  random = Math.random,
  profile: { position?: (typeof YOUTH_POSITIONS)[number]; baseStars?: number; maxStars?: number } = {},
) {
  const baseStars = profile.baseStars ?? 1;
  const maxStars = profile.maxStars ?? 6;
  const first = pickRandom(YOUTH_FIRST_NAMES, random);
  const last = pickRandom(YOUTH_LAST_NAMES, random);
  const position = profile.position ?? pickRandom(YOUTH_POSITIONS, random);
  const archetype = pickRandom(ARCHETYPES, random);
  const contentKey = `nlz-${Date.now()}-${Math.floor(random() * 1_000_000)}`;

  const market = computeCatalogPlayerMarketValues({
    base_stars: baseStars,
    potential_stars: maxStars - baseStars,
    skill_max: maxStars,
  });
  const chemistry = rollYouthPlayerChemistry(random);

  return {
    age: 17,
    age_group: "talent" as const,
    attacker_archetype: position === "ATT" || position === "MID" ? archetype : "beta",
    base_stars: baseStars,
    chemistry_left: chemistry.chemistry_left,
    chemistry_right: chemistry.chemistry_right,
    chemistry_symbol: "star" as const,
    content_key: contentKey,
    defender_archetype: position === "DEF" || position === "GK" ? archetype : "beta",
    display_name: `${first} ${last}`,
    eligible_positions: [position],
    metadata: { nlz_origin: true },
    minimum_bid: market.minimumBid,
    nationality: "NLZ",
    position,
    potential_stars: maxStars - baseStars,
    region: "academy",
    scouting_price: market.scoutingPrice,
    skill_max: maxStars,
    visibility: "private" as const,
  };
}

export function isNlzOriginPlayer(metadata: Record<string, unknown> | null | undefined) {
  return metadata?.nlz_origin === true;
}
