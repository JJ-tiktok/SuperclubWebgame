import { and, eq, inArray, ne } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { clubPlayers, contractListings, playerChoiceOffers } from "@/db/schema";
import { isSuperclub2 } from "./ruleset";
import { isContractPending } from "./superclub2";
import type { DraftPlayerRow, LobbySettings } from "./types";

/** Players that nobody owns but that are not on the market: released stars and open scouting orders. */
export async function loadReservedPlayerIds(db: Queryable, gameId: string): Promise<Set<string>> {
  const [listings, offers] = await Promise.all([
    db
      .select({ player_id: contractListings.player_id })
      .from(contractListings)
      .where(and(eq(contractListings.game_id, gameId), ne(contractListings.status, "sold"))),
    db
      .select({ candidates: playerChoiceOffers.candidates })
      .from(playerChoiceOffers)
      .where(and(eq(playerChoiceOffers.game_id, gameId), eq(playerChoiceOffers.status, "open"), eq(playerChoiceOffers.kind, "scouting_order"))),
  ]);
  const offered = offers.flatMap((offer) => (offer.candidates as DraftPlayerRow[]).map((player) => player.id));
  return new Set([...listings.map((row) => row.player_id), ...offered]);
}

/** Whether this player's contract ran out and its manager has not decided yet (no sale or transfer until then). */
export async function hasPendingContract(db: Queryable, settings: LobbySettings, clubPlayerIds: Array<string | null | undefined>) {
  const ids = clubPlayerIds.filter((id): id is string => Boolean(id));
  if (!isSuperclub2(settings) || ids.length === 0) return false;
  const rows = await db
    .select({ stars: clubPlayers.current_stars, ends: clubPlayers.contract_ends_season })
    .from(clubPlayers)
    .where(inArray(clubPlayers.id, ids));
  return rows.some((row) => isContractPending(row.stars, row.ends, Number(settings.seasonNumber ?? 1)));
}
