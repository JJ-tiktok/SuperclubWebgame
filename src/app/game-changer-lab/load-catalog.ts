import { parseEffects, categoryLabel } from "@/lib/game/game-changer-effects";
import type { GameChangerCategory } from "@/lib/lobby/types";
import { summarizeCardEffects } from "@/lib/game/game-changer-catalog";
import { asc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { gameChangerCards } from "@/db/schema";

export type GameChangerCatalogCard = {
  id: string;
  content_key: string;
  display_name: string;
  description: string;
  category: GameChangerCategory;
  categoryLabel: string;
  timing: string | null;
  play_window: string | null;
  draw_weight: number;
  visibility: string | null;
  effects: ReturnType<typeof parseEffects>;
  summary: ReturnType<typeof summarizeCardEffects>;
};

export async function loadGameChangerCatalog(): Promise<{ ok: true; cards: GameChangerCatalogCard[] } | { ok: false; error: string }> {
  let rows;
  try {
    rows = await getDb().select().from(gameChangerCards).orderBy(asc(gameChangerCards.category), asc(gameChangerCards.display_name));
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }

  const cards: GameChangerCatalogCard[] = rows.map((typed) => {
    const effects = parseEffects(typed.effects);
    return {
      id: typed.id,
      content_key: typed.content_key,
      display_name: typed.display_name,
      description: typed.description,
      category: typed.category as GameChangerCategory,
      categoryLabel: categoryLabel(typed.category as GameChangerCategory),
      timing: typed.timing,
      play_window: typed.play_window ?? null,
      draw_weight: Math.max(1, Math.trunc(Number(typed.draw_weight ?? 1))),
      visibility: typed.visibility,
      effects,
      summary: summarizeCardEffects(effects),
    };
  });

  return { ok: true, cards };
}
