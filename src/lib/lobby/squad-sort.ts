/** Sort orders for the own squad on the transfer market. */
export type SquadSortKey = "position" | "market" | "sale" | "profit" | "stars";

export const SQUAD_SORT_OPTIONS: Array<{ key: SquadSortKey; label: string }> = [
  { key: "position", label: "Position" },
  { key: "market", label: "Marktwert" },
  { key: "sale", label: "Verkaufserlös" },
  { key: "profit", label: "Gewinn" },
  { key: "stars", label: "Stärke" },
];

export type SquadSortValues = {
  position: string | null;
  stars: number;
  marketValue: number;
  salePayout: number;
  /** Null when the purchase price is unknown. */
  profit: number | null;
};

const POSITION_ORDER: Record<string, number> = { GK: 0, DEF: 1, MID: 2, ATT: 3 };

function byPosition(a: SquadSortValues, b: SquadSortValues) {
  return (POSITION_ORDER[a.position ?? ""] ?? 4) - (POSITION_ORDER[b.position ?? ""] ?? 4) || b.stars - a.stars;
}

function valueFor(key: Exclude<SquadSortKey, "position">, values: SquadSortValues) {
  if (key === "market") return values.marketValue;
  if (key === "sale") return values.salePayout;
  if (key === "profit") return values.profit;
  return values.stars;
}

/** Highest value first (or lowest with `ascending`); unknown values always last, ties by position. */
export function sortSquad<T>(items: T[], getValues: (item: T) => SquadSortValues, key: SquadSortKey, ascending = false): T[] {
  return items
    .map((item) => ({ item, values: getValues(item) }))
    .sort((left, right) => {
      if (key === "position") return byPosition(left.values, right.values) * (ascending ? -1 : 1);
      const a = valueFor(key, left.values);
      const b = valueFor(key, right.values);
      if (a === null || b === null) return a === b ? byPosition(left.values, right.values) : a === null ? 1 : -1;
      return (ascending ? a - b : b - a) || byPosition(left.values, right.values);
    })
    .map(({ item }) => item);
}
