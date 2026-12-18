import { and, desc, eq, inArray, lte, notInArray } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { pick } from "@/db/query-helpers";
import { clubPlayers, draftRounds, games, players } from "@/db/schema";
import { DRAFT_SQUAD_SIZE, getDraftPickOrder } from "@/lib/game/rules";
import { DRAFT_PLAYER_COLUMNS, shuffleDraftPlayers } from "./draft";
import type { DraftPlayerRow, LobbyClub, LobbyGame } from "./types";

const DRAFT_ROUND_COLUMNS = ["id", "game_id", "round_index", "board_player_ids", "pick_order_club_ids", "picks", "completed"] as const;

type DraftRoundRow = {
  id: string;
  game_id: string;
  round_index: number;
  board_player_ids: string[];
  pick_order_club_ids: string[];
  picks: unknown[];
  completed: boolean;
};

export async function ensureDraftRound(params: { db: Queryable; game: LobbyGame; clubs: LobbyClub[]; roundIndex?: number }) {
  const { db, game, clubs, roundIndex = 0 } = params;

  const [existing] = await db
    .select(pick(draftRounds, DRAFT_ROUND_COLUMNS))
    .from(draftRounds)
    .where(and(eq(draftRounds.game_id, game.id), eq(draftRounds.completed, false)))
    .orderBy(desc(draftRounds.round_index))
    .limit(1);

  if (existing) {
    return existing as DraftRoundRow;
  }

  return createDraftRound({ db, game, clubs, roundIndex });
}

export async function createDraftRound(params: { db: Queryable; game: LobbyGame; clubs: LobbyClub[]; roundIndex: number }) {
  const { db, game, clubs, roundIndex } = params;
  const clubIds = clubs.map((club) => club.id);

  if (clubIds.length < 1) {
    throw new Error("Der Draft braucht mindestens einen Club.");
  }

  const ownedPlayerIds = await getOwnedPlayerIds(db, clubIds);
  const maxDraftStars = Number(game.settings?.max_draft_stars ?? 5);
  const conditions = [lte(players.base_stars, maxDraftStars), inArray(players.visibility, ["room", "public"])];
  if (ownedPlayerIds.length > 0) {
    conditions.push(notInArray(players.id, ownedPlayerIds));
  }

  const candidates = (await db
    .select(pick(players, DRAFT_PLAYER_COLUMNS))
    .from(players)
    .where(and(...conditions))
    .limit(300)) as unknown as DraftPlayerRow[];

  const boardPlayers = shuffleDraftPlayers(candidates).slice(0, 16);

  if (boardPlayers.length < 16) {
    throw new Error(`Nicht genug Draft-Spieler gefunden. Benoetigt werden 16 Spieler mit maximal ${maxDraftStars} Sternen.`);
  }

  const pickOrderClubIds = getDraftPickOrder(clubIds, roundIndex, 16);

  const [draftRound] = await db
    .insert(draftRounds)
    .values({
      game_id: game.id,
      round_index: roundIndex,
      board_player_ids: boardPlayers.map((player) => player.id),
      pick_order_club_ids: pickOrderClubIds,
      picks: [],
      completed: false,
    })
    .returning(pick(draftRounds, DRAFT_ROUND_COLUMNS));

  await db.update(games).set({ current_turn_club_id: pickOrderClubIds[0] ?? null }).where(eq(games.id, game.id));

  return draftRound as DraftRoundRow;
}

export async function getSquadCounts(db: Queryable, clubIds: string[]) {
  const counts = new Map<string, number>();
  if (clubIds.length === 0) {
    return counts;
  }

  const rows = await db.select({ club_id: clubPlayers.club_id }).from(clubPlayers).where(inArray(clubPlayers.club_id, clubIds));
  for (const row of rows) {
    counts.set(row.club_id, (counts.get(row.club_id) ?? 0) + 1);
  }
  return counts;
}

export async function getOwnedPlayerIds(db: Queryable, clubIds: string[]) {
  if (clubIds.length === 0) {
    return [];
  }

  const rows = await db.select({ player_id: clubPlayers.player_id }).from(clubPlayers).where(inArray(clubPlayers.club_id, clubIds));
  return [...new Set(rows.map((row) => row.player_id))];
}

export function allDraftSquadsComplete(squadCounts: Map<string, number>, clubIds: string[]) {
  return clubIds.every((clubId) => (squadCounts.get(clubId) ?? 0) >= DRAFT_SQUAD_SIZE);
}
