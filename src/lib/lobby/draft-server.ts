import { and, asc, desc, eq, inArray, lte, notInArray } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { appendGameEvent, withGameTx } from "@/db/game-tx";
import { pick } from "@/db/query-helpers";
import { clubPlayers, clubs as clubsTable, draftRounds, games, players } from "@/db/schema";
import { DRAFT_SQUAD_SIZE, getDraftPickOrder } from "@/lib/game/rules";
import { DRAFT_PLAYER_COLUMNS, shuffleDraftPlayers } from "./draft";
import { computeCatalogPlayerMarketValues } from "./player-market";
import { syncClubSquadCache } from "./squad-cache";
import type { DraftPickSnapshot, DraftPlayerRow, LobbyClub, LobbyGame } from "./types";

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

export type DraftPickResult = { ok: true } | { ok: false; reason: "not_draft_phase" };

/**
 * One draft pick: adds the player to the club, advances the turn, and opens
 * the next round or ends the draft when the board is empty. Runs locked, so
 * two picks for the same turn (double click, two tabs) cannot both succeed.
 * Rule violations throw an Error with a message for the player.
 */
export async function makeDraftPick(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; playerId: string },
): Promise<DraftPickResult> {
  const { gameId, userId, clubId, playerId } = params;

  return withGameTx(db, gameId, async (tx): Promise<DraftPickResult> => {
    const [gameRows, clubRows] = await Promise.all([
      tx.select(pick(games, ["id", "room_code", "phase", "host_clerk_user_id", "current_turn_club_id", "settings"])).from(games).where(eq(games.id, gameId)),
      tx
        .select(pick(clubsTable, ["id", "game_id", "clerk_user_id", "club_name", "manager_name", "money", "points", "is_ready", "created_at"]))
        .from(clubsTable)
        .where(eq(clubsTable.game_id, gameId))
        .orderBy(asc(clubsTable.created_at)),
    ]);
    const game = gameRows[0] as unknown as LobbyGame;
    const clubs = clubRows as unknown as LobbyClub[];

    if (game.phase !== "draft") {
      return { ok: false, reason: "not_draft_phase" };
    }

    const ownClub = clubs.find((club) => club.clerk_user_id === userId);
    if (!ownClub || ownClub.id !== clubId) {
      throw new Error("Du kannst nur fuer deinen eigenen Club draften.");
    }

    const [draftRound] = await tx
      .select(pick(draftRounds, DRAFT_ROUND_COLUMNS))
      .from(draftRounds)
      .where(and(eq(draftRounds.game_id, gameId), eq(draftRounds.completed, false)))
      .orderBy(desc(draftRounds.round_index))
      .limit(1);

    if (!draftRound) {
      throw new Error("Kein aktives Draftboard gefunden.");
    }

    const picks = (Array.isArray(draftRound.picks) ? draftRound.picks : []) as DraftPickSnapshot[];
    const currentClubId = draftRound.pick_order_club_ids[picks.length];

    if (currentClubId !== ownClub.id || game.current_turn_club_id !== ownClub.id) {
      throw new Error("Du bist aktuell nicht am Zug.");
    }

    if (!draftRound.board_player_ids.includes(playerId) || picks.some((entry) => entry.playerId === playerId)) {
      throw new Error("Dieser Spieler ist nicht mehr verfuegbar.");
    }

    const clubIds = clubs.map((club) => club.id);
    const [[player], squadCounts] = await Promise.all([
      tx.select(pick(players, ["id", "base_stars", "potential_stars", "skill_max"])).from(players).where(eq(players.id, playerId)),
      getSquadCounts(tx, clubIds),
    ]);

    if (!player) {
      throw new Error("Dieser Spieler ist nicht mehr verfuegbar.");
    }

    if (Number(player.base_stars) > Number(game.settings?.max_draft_stars ?? 5)) {
      throw new Error("Dieser Spieler ueberschreitet das Sternlimit fuer diesen Draft.");
    }

    if ((squadCounts.get(ownClub.id) ?? 0) >= DRAFT_SQUAD_SIZE) {
      throw new Error("Dein Draftkader ist bereits voll.");
    }

    await tx.insert(clubPlayers).values({
      club_id: ownClub.id,
      current_stars: player.base_stars,
      current_zone: "bench",
      player_id: playerId,
      purchase_price: computeCatalogPlayerMarketValues(player).scoutingPrice,
      stars_at_acquisition: player.base_stars,
    });

    const ownSquadStats = (await syncClubSquadCache(tx, ownClub.id)).get(ownClub.id);
    const nextPicks: DraftPickSnapshot[] = [
      ...picks,
      { pickIndex: picks.length, clubId: ownClub.id, playerId, pickedAt: new Date().toISOString() },
    ];
    const roundComplete = nextPicks.length >= draftRound.board_player_ids.length;

    await tx.update(draftRounds).set({ picks: nextPicks, completed: roundComplete }).where(eq(draftRounds.id, draftRound.id));

    const nextSquadCounts = new Map(squadCounts);
    nextSquadCounts.set(ownClub.id, (nextSquadCounts.get(ownClub.id) ?? 0) + 1);
    const nextClubId = roundComplete ? null : (draftRound.pick_order_club_ids[nextPicks.length] ?? null);

    if (!roundComplete) {
      await tx.update(games).set({ current_turn_club_id: nextClubId }).where(eq(games.id, gameId));
    } else if (allDraftSquadsComplete(nextSquadCounts, clubIds)) {
      await tx.update(games).set({ current_turn_club_id: null }).where(eq(games.id, gameId));
    } else {
      await createDraftRound({ db: tx, game, clubs, roundIndex: draftRound.round_index + 1 });
    }

    const lastPick = nextPicks.at(-1)!;
    await appendGameEvent(tx, {
      gameId,
      type: "DRAFT_PICK_MADE",
      actorClerkUserId: userId,
      payload: {
        clubId: ownClub.id,
        nextClubId,
        pickIndex: lastPick.pickIndex,
        pickedAt: lastPick.pickedAt,
        playerId,
        roundComplete,
        roundId: draftRound.id,
        squadCount: ownSquadStats?.squad_size ?? nextSquadCounts.get(ownClub.id) ?? 0,
        squadStars: ownSquadStats?.squad_stars,
      },
    });

    return { ok: true };
  });
}
