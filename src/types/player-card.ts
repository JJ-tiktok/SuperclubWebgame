import type { PlayerCard } from "@/lib/game/types";
import {
  computePlayerMarketValues,
  resolvePlayerSkillDisplayMax,
  toCardMarketDisplay,
} from "@/lib/lobby/player-market";
import type { ArchetypeRole, ArchetypeSymbol, PlayerArchetype } from "@/lib/lobby/archetypes";

export type PlayerAgeGroup = "talent" | "prime" | "veteran";
export type ChemistrySymbol = "star" | "dot" | "link";
export type CardTier = "standard" | "rare" | "epic" | "legend" | "veteran";
export type PlayerCardPosition = "GK" | "DEF" | "MID" | "ATT";
export type PlayerPositionGroup = "GK" | "DEF" | "DEF_MID" | "MID" | "MID_ATT" | "ATT" | "ALL";
export type StarState = "filled" | "empty" | "veteran" | "disabled";
export type PlayerCardArchetype = {
  key: PlayerArchetype;
  label: string;
  role: ArchetypeRole;
  symbol: ArchetypeSymbol;
};

export const MINIMUM_FORMATION_COUNTS = {
  ATT: 2,
  DEF: 3,
  MID: 3,
} satisfies Partial<Record<PlayerCardPosition, number>>;

export type PlayerCardData = {
  id: string;
  name: string;
  position: PlayerCardPosition;
  positions: PlayerCardPosition[];
  role?: string;
  nationality?: string;
  age?: number;
  ageGroup: PlayerAgeGroup;
  skill: {
    current: number;
    potential: number;
    max: number;
    veteranFallback?: number | null;
  };
  chemistry: {
    left: boolean;
    right: boolean;
    symbol: ChemistrySymbol;
  };
  archetypes?: {
    attack?: PlayerCardArchetype | null;
    defense?: PlayerCardArchetype | null;
  };
  market: {
    transferFee: number;
    scoutingFee: number;
    currency: string;
  };
  cardStyle: {
    tier: CardTier;
    theme?: string;
  };
};

export type PlayerCardTheme = "blue" | "green" | "gold" | "purple" | "dark";

/** One signal colour per position; the card itself stays dark. */
const POSITION_ACCENTS: Record<PlayerPositionGroup, string> = {
  ALL: "#b39dfb",
  ATT: "#43dd9d",
  DEF: "#ff7d92",
  DEF_MID: "#ff9d57",
  GK: "#dfe8ee",
  MID: "#ffc845",
  MID_ATT: "#3fd8c9",
};

export function getPositionGroup(positions: PlayerCardPosition[]): PlayerPositionGroup {
  const unique = Array.from(new Set(positions)).sort();
  const key = unique.join("_");

  if (unique.length === 4) {
    return "ALL";
  }

  if (key === "ATT") return "ATT";
  if (key === "DEF") return "DEF";
  if (key === "DEF_MID") return "DEF_MID";
  if (key === "GK") return "GK";
  if (key === "MID") return "MID";
  if (key === "ATT_MID") return "MID_ATT";

  return "ALL";
}

export function getPositionAccent(player: Pick<PlayerCardData, "position" | "positions">) {
  return POSITION_ACCENTS[getPositionGroup(player.positions.length > 0 ? player.positions : [player.position])];
}

export function getPositionLabel(positions: PlayerCardPosition[]) {
  const group = getPositionGroup(positions);
  const labels: Record<PlayerPositionGroup, string> = {
    ALL: "ALLE",
    ATT: "ANG",
    DEF: "ABW",
    DEF_MID: "ABW/MF",
    GK: "TW",
    MID: "MF",
    MID_ATT: "MF/ANG",
  };

  return labels[group];
}

export function getSkillStarStates(player: PlayerCardData): StarState[] {
  const stars: StarState[] = [];
  const max = Math.max(0, Math.floor(player.skill.max));
  const current = Math.max(0, Math.floor(player.skill.current));
  const veteranFallback = player.skill.veteranFallback ?? 0;

  for (let i = 1; i <= max; i += 1) {
    if (i <= current) {
      stars.push("filled");
    } else if (player.ageGroup === "veteran" && veteranFallback > 0 && i <= veteranFallback) {
      stars.push("veteran");
    } else {
      stars.push("empty");
    }
  }

  return stars;
}

export function getTotalSkillValue(player: PlayerCardData) {
  const max = Math.max(0, Math.floor(player.skill.max));
  const current = Math.max(0, Math.floor(player.skill.current));

  return Math.min(max, current);
}

/** Grosses Rating auf der Karte: aktuelle Sterne (wie gefuellte Skill-Sterne). */
export function getCardSkillRating(player: PlayerCardData) {
  return getTotalSkillValue(player);
}

export function calculateCardChemistryBonus(players: Array<Pick<PlayerCardData, "chemistry">>) {
  const leftLinks = players.filter((player) => player.chemistry.left).length;
  const rightLinks = players.filter((player) => player.chemistry.right).length;

  return Math.min(leftLinks, rightLinks);
}

export function formatMarketValue(value: number, currency: string) {
  const formatted = new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
    minimumFractionDigits: 0,
  }).format(value);

  return `${formatted}${currency}`;
}

export function mapEnginePlayerToCardData(player: PlayerCard): PlayerCardData {
  const chemistryLeft = player.chemistry === "left" || player.chemistry === "both";
  const chemistryRight = player.chemistry === "right" || player.chemistry === "both";
  const currentStars = Math.max(0, Math.trunc(player.baseStars));
  const skillMax = resolvePlayerSkillDisplayMax({
    baseStars: currentStars,
    currentStars,
    potentialStars: player.potentialStars,
  });
  const market = toCardMarketDisplay(
    computePlayerMarketValues({
      potentialCeiling: skillMax,
      stars: currentStars,
    }),
  );

  return {
    ageGroup: "prime",
    cardStyle: {
      theme: "dark",
      tier: "standard",
    },
    chemistry: {
      left: chemistryLeft,
      right: chemistryRight,
      symbol: "star",
    },
    id: player.id,
    market,
    name: player.name,
    position: player.position,
    positions: [player.position],
    role: player.region,
    skill: {
      current: currentStars,
      max: skillMax,
      potential: Math.max(currentStars, currentStars + player.potentialStars),
      veteranFallback: null,
    },
  };
}
