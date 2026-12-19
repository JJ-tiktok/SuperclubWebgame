import { sql } from "drizzle-orm";
import { clubPlayers, players } from "@/db/schema";

/**
 * Talent limit of an owned player: catalog value plus the bonus earned in this
 * game (cards, sponsors). The catalog is shared by all games and never changed.
 * Use in selects that join club_players with players.
 */
export const ownedSkillMax = sql<number>`(${players.skill_max} + ${clubPlayers.skill_max_bonus})`.mapWith(Number);
