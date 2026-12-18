import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { withGameTx } from "@/db/game-tx";
import { pick } from "@/db/query-helpers";
import { clubs, games, investments } from "@/db/schema";
import {
  canUpgradeEndgameFacility,
  getEndgameFacilityLevel,
  getInvestmentActionLimit,
  isEndgameFacilityAction,
  resolveClubInvestmentStatus,
} from "./endgame-facilities";
import { canUpgradeFacility, type UpgradeAction } from "./investments";
import { isInvestmentPhase } from "./phases";
import { isSponsoringEnabled, isStadiumUpgradeBlockedBySponsor } from "./sponsoring";
import { loadClubSponsorContracts, onSponsorStadiumUpgrade } from "./sponsoring-server";
import { loadClubStaffEffects } from "./staff-effects";
import type { LobbyClub, LobbyGame } from "./types";

export function isUpgradeAction(value: string): value is UpgradeAction {
  return value === "training" || value === "scouting" || value === "stadium";
}

function getClubFacilityLevel(club: Pick<LobbyClub, "scouting_level" | "stadium_level" | "training_level">, action: UpgradeAction) {
  if (action === "scouting") return club.scouting_level ?? 1;
  if (action === "stadium") return club.stadium_level ?? 1;
  return club.training_level ?? 1;
}

/** `rejected` without a message: the button should not have been clickable, just reload the page. */
export type InvestmentResult = { ok: true } | { ok: false; sponsorError?: string };

const CLUB_COLUMNS = [
  "id", "game_id", "clerk_user_id", "money", "training_level", "scouting_level", "stadium_level", "medical_center_level",
  "analytics_hub_level", "youth_academy_level", "construction_yard_built", "status", "status_override",
  "status_override_until_season",
] as const;

/**
 * Builds or upgrades one facility. Locked on the game, so a double click
 * cannot spend the same money or the same action slot twice.
 */
export async function upgradeInvestment(
  db: Database,
  params: { gameId: string; userId: string; clubId: string; action: string },
): Promise<InvestmentResult> {
  const { gameId, userId, clubId, action: actionRaw } = params;
  const isClassic = isUpgradeAction(actionRaw);
  if (!isClassic && !isEndgameFacilityAction(actionRaw)) {
    return { ok: false };
  }

  return withGameTx(db, gameId, async (tx): Promise<InvestmentResult> => {
    const [[gameRow], [clubRow]] = await Promise.all([
      tx.select(pick(games, ["phase", "settings"])).from(games).where(eq(games.id, gameId)),
      tx.select(pick(clubs, CLUB_COLUMNS)).from(clubs).where(and(eq(clubs.id, clubId), eq(clubs.game_id, gameId))),
    ]);
    const game = gameRow as unknown as Pick<LobbyGame, "phase" | "settings">;
    const club = clubRow as unknown as LobbyClub | undefined;

    if (!club || club.clerk_user_id !== userId) {
      throw new Error("Du kannst nur deinen eigenen Club ausbauen.");
    }
    if (!isInvestmentPhase(game.phase)) {
      return { ok: false };
    }

    const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
    const [investmentRows, staffEffects] = await Promise.all([
      tx
        .select({ action: investments.action })
        .from(investments)
        .where(and(eq(investments.club_id, clubId), eq(investments.season_number, seasonNumber))),
      loadClubStaffEffects(tx, clubId),
    ]);

    const extraActionBonus = staffEffects
      .filter((effect) => effect.type === "investment_action_bonus")
      .reduce((sum, effect) => sum + Number(effect.extra ?? 0), 0);
    const actionsThisSeason = investmentRows.map((row) => row.action);
    const actionLimit = getInvestmentActionLimit(extraActionBonus, club.construction_yard_built ?? false);
    const money = Number(club.money);

    let cost: number;
    let clubUpdate: Partial<typeof clubs.$inferInsert>;

    if (isClassic) {
      const currentLevel = getClubFacilityLevel(club, actionRaw);
      const check = canUpgradeFacility({ action: actionRaw, actionsThisSeason, currentLevel, extraActionBonus, money, actionLimit });
      if (!check.ok) {
        return { ok: false };
      }
      if (actionRaw === "stadium" && isSponsoringEnabled(game.settings)) {
        if (isStadiumUpgradeBlockedBySponsor(await loadClubSponsorContracts(tx, clubId))) {
          return { ok: false, sponsorError: "Denkmalschutz: Stadionausbau während Sponsoring gesperrt" };
        }
      }
      cost = check.cost;
      clubUpdate = { [`${actionRaw}_level`]: currentLevel + 1 };
    } else {
      const currentLevel = getEndgameFacilityLevel(club, actionRaw);
      const check = canUpgradeEndgameFacility({
        action: actionRaw,
        actionsThisSeason,
        clubStatus: resolveClubInvestmentStatus(club, seasonNumber),
        currentLevel,
        money,
        actionLimit,
      });
      if (!check.ok) {
        return { ok: false };
      }
      cost = check.cost;
      clubUpdate =
        actionRaw === "construction_yard"
          ? { construction_yard_built: true }
          : actionRaw === "medical"
            ? { medical_center_level: currentLevel + 1 }
            : actionRaw === "analytics"
              ? { analytics_hub_level: currentLevel + 1 }
              : { youth_academy_level: currentLevel + 1 };
    }

    await tx.insert(investments).values({ action: actionRaw, club_id: clubId, cost, game_id: gameId, season_number: seasonNumber });
    await tx.update(clubs).set({ ...clubUpdate, money: money - cost }).where(eq(clubs.id, clubId));

    if (actionRaw === "stadium" && isSponsoringEnabled(game.settings)) {
      await onSponsorStadiumUpgrade(tx, clubId, seasonNumber);
    }

    await tx
      .update(games)
      .set({ last_saved_at: new Date().toISOString(), last_saved_by_clerk_user_id: userId, save_status: "active" })
      .where(eq(games.id, gameId));
    return { ok: true };
  });
}
