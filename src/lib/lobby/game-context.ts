import { asc, eq } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { pick } from "@/db/query-helpers";
import { clubs as clubsTable, games } from "@/db/schema";
import type { LobbyClub, LobbyGame } from "./types";

const GAME_COLUMNS = ["id", "room_code", "phase", "host_clerk_user_id", "current_turn_club_id", "settings"] as const;
const CLUB_COLUMNS = [
  "id", "game_id", "clerk_user_id", "club_name", "manager_name", "money", "points", "is_ready", "created_at",
  "scouting_level", "training_level", "stadium_level", "season_rank", "status", "status_override",
  "status_override_until_season", "attractiveness_stars", "offseason_scouting_capacity", "offseason_training_capacity",
  "prestige_state",
] as const;

export type GameClubContext = { game: LobbyGame; clubs: LobbyClub[]; ownClub: LobbyClub };

/** The game, all clubs (in join order) and the signed-in player's club. */
export async function loadGameClubContext(db: Queryable, gameId: string, userId: string): Promise<GameClubContext> {
  const [[game], clubs] = await Promise.all([
    db.select(pick(games, GAME_COLUMNS)).from(games).where(eq(games.id, gameId)),
    db.select(pick(clubsTable, CLUB_COLUMNS)).from(clubsTable).where(eq(clubsTable.game_id, gameId)).orderBy(asc(clubsTable.created_at)),
  ]);
  if (!game) {
    throw new Error("Spiel nicht gefunden.");
  }

  const lobbyClubs = clubs as unknown as LobbyClub[];
  const ownClub = lobbyClubs.find((club) => club.clerk_user_id === userId);
  if (!ownClub) {
    throw new Error("Du bist in diesem Spielstand keinem Club zugeordnet.");
  }
  return { game: game as unknown as LobbyGame, clubs: lobbyClubs, ownClub };
}

/** Marks the game as just saved by this player. */
export async function touchGameSave(db: Queryable, gameId: string, userId: string) {
  await db
    .update(games)
    .set({ last_saved_at: new Date().toISOString(), last_saved_by_clerk_user_id: userId, save_status: "active" })
    .where(eq(games.id, gameId));
}
