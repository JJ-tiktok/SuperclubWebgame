import { and, asc, eq } from "drizzle-orm";
import type { Database, Queryable } from "@/db/client";
import { withGameTx } from "@/db/game-tx";
import { pick } from "@/db/query-helpers";
import { clubs as clubsTable, gameMembers, gameSaves, games } from "@/db/schema";
import { getClubSelectionName, isClubNameTaken, type ClubSelection } from "./custom-clubs";
import { ensureDraftRound } from "./draft-server";
import { selectPhilosophyForClub } from "./prestige-server";
import { canStartLobby, generateRoomCode } from "./rules";
import type { PhilosophyId } from "./prestige";
import type { LobbyClub, LobbyGame, LobbySettings } from "./types";

/**
 * Database side of the lobby: create, join, ready, philosophy, start, save.
 * Every change runs in one transaction; changes to an existing game lock it
 * first (withGameTx), so parallel clicks are processed one after the other.
 */

export type LobbyUser = { userId: string; displayName: string; imageUrl: string | null };
export type LobbyResult = { ok: true; game: LobbyGame } | { ok: false; error: string };

const GAME_COLUMNS = [
  "id", "room_code", "phase", "host_clerk_user_id", "settings", "save_name", "save_status", "save_version",
  "last_saved_at", "last_saved_by_clerk_user_id",
] as const;

const CLUB_COLUMNS = [
  "id", "game_id", "clerk_user_id", "club_template_id", "club_name", "club_slogan", "club_color", "manager_name",
  "money", "points", "is_ready", "image_url", "philosophy_id", "philosophy_fulfilled", "prestige_points", "created_at",
] as const;

const MEMBER_COLUMNS = [
  "id", "game_id", "clerk_user_id", "display_name", "image_url", "is_host", "phase_done", "phase_done_at", "joined_at",
] as const;

export async function loadLobbyGame(db: Queryable, gameId: string): Promise<LobbyGame> {
  const [game] = await db.select(pick(games, GAME_COLUMNS)).from(games).where(eq(games.id, gameId)).limit(1);
  if (!game) {
    throw new Error("Spiel nicht gefunden.");
  }
  return game as unknown as LobbyGame;
}

export async function getLobbyClubs(db: Queryable, gameId: string): Promise<LobbyClub[]> {
  const rows = await db
    .select(pick(clubsTable, CLUB_COLUMNS))
    .from(clubsTable)
    .where(eq(clubsTable.game_id, gameId))
    .orderBy(asc(clubsTable.created_at));
  return rows as unknown as LobbyClub[];
}

async function touchGameSaveMetadata(db: Queryable, gameId: string, clerkUserId: string) {
  await db
    .update(games)
    .set({ last_saved_at: new Date().toISOString(), last_saved_by_clerk_user_id: clerkUserId, save_status: "active" })
    .where(eq(games.id, gameId));
}

export async function writeGameSaveCheckpoint(params: {
  db: Queryable;
  gameId: string;
  clerkUserId: string;
  saveName: string;
  incrementVersion?: boolean;
}) {
  const { db, gameId, clerkUserId, saveName, incrementVersion = true } = params;

  const [gameRows, clubs, members] = await Promise.all([
    db.select(pick(games, [...GAME_COLUMNS, "created_at", "updated_at"])).from(games).where(eq(games.id, gameId)).limit(1),
    getLobbyClubs(db, gameId),
    db.select(pick(gameMembers, MEMBER_COLUMNS)).from(gameMembers).where(eq(gameMembers.game_id, gameId)).orderBy(asc(gameMembers.joined_at)),
  ]);
  const game = gameRows[0];
  if (!game) {
    throw new Error("Spiel nicht gefunden.");
  }

  const nextVersion = incrementVersion ? (game.save_version ?? 1) + 1 : (game.save_version ?? 1);
  const savedAt = new Date().toISOString();
  const snapshot = {
    game: { ...game, save_version: nextVersion, last_saved_at: savedAt, last_saved_by_clerk_user_id: clerkUserId },
    clubs,
    members,
  };

  await db.insert(gameSaves).values({
    game_id: gameId,
    saved_by_clerk_user_id: clerkUserId,
    save_name: saveName,
    save_version: nextVersion,
    phase: game.phase,
    snapshot,
  });

  await db
    .update(games)
    .set({ last_saved_at: savedAt, last_saved_by_clerk_user_id: clerkUserId, save_status: "active", save_version: nextVersion })
    .where(eq(games.id, gameId));
}

async function upsertMembershipAndClub(db: Queryable, game: LobbyGame, user: LobbyUser, clubSelection: ClubSelection, isHost: boolean) {
  const clubFields =
    clubSelection.kind === "template"
      ? {
          club_template_id: clubSelection.template.id,
          club_name: clubSelection.template.name,
          club_slogan: clubSelection.template.slogan,
          club_color: clubSelection.template.color,
        }
      : { club_template_id: null, club_name: clubSelection.club_name, club_slogan: null, club_color: clubSelection.club_color };

  const memberFields = { display_name: user.displayName, image_url: user.imageUrl, is_host: isHost };
  await db
    .insert(gameMembers)
    .values({ game_id: game.id, clerk_user_id: user.userId, ...memberFields })
    .onConflictDoUpdate({ target: [gameMembers.game_id, gameMembers.clerk_user_id], set: memberFields });

  const club = {
    ...clubFields,
    manager_name: user.displayName,
    image_url: user.imageUrl,
    money: game.settings.starting_money,
    is_ready: false,
  };
  await db
    .insert(clubsTable)
    .values({ game_id: game.id, clerk_user_id: user.userId, ...club })
    .onConflictDoUpdate({ target: [clubsTable.game_id, clubsTable.clerk_user_id], set: club });
}

/** Creates the game with the host's club and the first save point, all or nothing. */
export async function createLobbyGame(
  db: Database,
  params: { user: LobbyUser; settings: LobbySettings; clubSelection: ClubSelection },
): Promise<LobbyGame> {
  const { user, settings, clubSelection } = params;
  return db.transaction(async (tx) => {
    let created: LobbyGame | null = null;

    for (let attempt = 0; attempt < 8 && !created; attempt += 1) {
      const roomCode = generateRoomCode();
      const [row] = await tx
        .insert(games)
        .values({
          room_code: roomCode,
          phase: "lobby",
          host_clerk_user_id: user.userId,
          save_name: `Room ${roomCode}`,
          save_status: "active",
          last_saved_at: new Date().toISOString(),
          last_saved_by_clerk_user_id: user.userId,
          save_version: 1,
          settings,
        })
        .onConflictDoNothing({ target: games.room_code })
        .returning(pick(games, GAME_COLUMNS));
      created = (row as unknown as LobbyGame | undefined) ?? null;
    }

    if (!created) {
      throw new Error("Konnte keinen freien Room-Code erzeugen.");
    }

    await upsertMembershipAndClub(tx, created, user, clubSelection, true);
    await writeGameSaveCheckpoint({ db: tx, gameId: created.id, clerkUserId: user.userId, saveName: "Lobby erstellt", incrementVersion: false });
    return created;
  });
}

/** Joins (or re-joins) a lobby. Locked, so two players cannot take the same club at once. */
export async function joinLobbyGame(
  db: Database,
  params: { roomCode: string; user: LobbyUser; clubSelection: ClubSelection },
): Promise<LobbyResult> {
  const { roomCode, user, clubSelection } = params;
  const [found] = await db.select({ id: games.id }).from(games).where(eq(games.room_code, roomCode)).limit(1);

  if (!found) {
    return { ok: false, error: "Dieser Room-Code existiert nicht." };
  }

  return withGameTx(db, found.id, async (tx): Promise<LobbyResult> => {
    const game = await loadLobbyGame(tx, found.id);

    if (game.phase !== "lobby") {
      return { ok: false, error: "Dieses Spiel ist nicht mehr in der Lobby." };
    }

    const existingClubs = await getLobbyClubs(tx, game.id);
    const templateTaken =
      clubSelection.kind === "template" &&
      existingClubs.some((club) => club.club_template_id === clubSelection.template.id && club.clerk_user_id !== user.userId);

    if (templateTaken) {
      return { ok: false, error: "Dieser Verein ist in der Lobby bereits vergeben." };
    }

    if (isClubNameTaken(existingClubs, getClubSelectionName(clubSelection), user.userId)) {
      return { ok: false, error: "Dieser Clubname ist in der Lobby bereits vergeben." };
    }

    await upsertMembershipAndClub(tx, game, user, clubSelection, game.host_clerk_user_id === user.userId);
    return { ok: true, game };
  });
}

export async function setLobbyClubName(db: Database, gameId: string, userId: string, clubName: string) {
  await withGameTx(db, gameId, async (tx) => {
    await tx
      .update(clubsTable)
      .set({ club_name: clubName })
      .where(and(eq(clubsTable.game_id, gameId), eq(clubsTable.clerk_user_id, userId)));
    await touchGameSaveMetadata(tx, gameId, userId);
  });
}

export async function setLobbyClubReady(db: Database, gameId: string, userId: string, ready: boolean) {
  await withGameTx(db, gameId, async (tx) => {
    await tx
      .update(clubsTable)
      .set({ is_ready: ready })
      .where(and(eq(clubsTable.game_id, gameId), eq(clubsTable.clerk_user_id, userId)));
    await touchGameSaveMetadata(tx, gameId, userId);
  });
}

export async function chooseLobbyPhilosophy(db: Database, gameId: string, userId: string, philosophyId: PhilosophyId): Promise<LobbyResult> {
  return withGameTx(db, gameId, async (tx): Promise<LobbyResult> => {
    const game = await loadLobbyGame(tx, gameId);

    if (game.phase !== "lobby") {
      return { ok: false, error: "Philosophie kann nur in der Lobby gewaehlt werden." };
    }

    const [club] = await tx
      .select({ id: clubsTable.id })
      .from(clubsTable)
      .where(and(eq(clubsTable.game_id, gameId), eq(clubsTable.clerk_user_id, userId)))
      .limit(1);

    if (!club) {
      return { ok: false, error: "Kein Club gefunden." };
    }

    await selectPhilosophyForClub(tx, gameId, club.id, philosophyId);
    await touchGameSaveMetadata(tx, gameId, userId);
    return { ok: true, game };
  });
}

/** Moves the lobby to the draft with the first draft round. A second click finds the game already started. */
export async function startLobbyGame(db: Database, gameId: string, userId: string): Promise<LobbyResult> {
  return withGameTx(db, gameId, async (tx): Promise<LobbyResult> => {
    const game = await loadLobbyGame(tx, gameId);
    const clubs = await getLobbyClubs(tx, gameId);
    const canStart = canStartLobby(game, clubs, userId);

    if (!canStart.ok) {
      return { ok: false, error: canStart.error };
    }

    await tx.update(games).set({ phase: "draft" }).where(eq(games.id, gameId));
    await ensureDraftRound({ db: tx, game: { ...game, phase: "draft" }, clubs, roundIndex: 0 });
    await writeGameSaveCheckpoint({ db: tx, gameId, clerkUserId: userId, saveName: "Spiel gestartet" });
    return { ok: true, game };
  });
}

export async function saveLobbyGame(db: Database, gameId: string, userId: string): Promise<LobbyResult> {
  return withGameTx(db, gameId, async (tx): Promise<LobbyResult> => {
    const game = await loadLobbyGame(tx, gameId);

    if (game.host_clerk_user_id !== userId) {
      return { ok: false, error: "Nur der Host kann einen Spielstand speichern." };
    }

    await writeGameSaveCheckpoint({ db: tx, gameId, clerkUserId: userId, saveName: "Manueller Speicherpunkt" });
    return { ok: true, game };
  });
}
