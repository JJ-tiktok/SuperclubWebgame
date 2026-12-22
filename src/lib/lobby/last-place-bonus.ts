import { getOffseasonCardCandidates, isOffseasonCardChoicePayload } from "@/lib/game/game-changer-effects";
import type { GameChangerCategory } from "@/lib/lobby/types";
import type { LastPlaceBonusSnapshot } from "@/lib/lobby/types";
import { normalizePrestigeState, type PrestigeState } from "@/lib/lobby/prestige";

export type { LastPlaceBonusSnapshot };
export { getOffseasonCardCandidates, isOffseasonCardChoicePayload };

export const LAST_PLACE_BONUS_MONEY = 5_000_000;
export const OFFSEASON_GAME_CHANGER_CATEGORIES: GameChangerCategory[] = ["good_news", "secret_weapon"];

export type LastPlaceBonusType = "training" | "money" | "game_changer";

export type OffseasonGameChangerCandidate = {
  card_id: string;
  display_name: string;
  description: string;
  category: GameChangerCategory;
  effects: unknown[];
};

export function isLastPlaceBonusEligible(state: PrestigeState, seasonNumber: number): boolean {
  return state.last_place_bonus_season === seasonNumber;
}

export function hasClaimedLastPlaceBonus(state: PrestigeState, seasonNumber: number): boolean {
  return state.last_place_bonus_claimed_season === seasonNumber;
}

export function canClaimLastPlaceBonus(state: PrestigeState, seasonNumber: number): boolean {
  return isLastPlaceBonusEligible(state, seasonNumber) && !hasClaimedLastPlaceBonus(state, seasonNumber);
}

export function buildLastPlaceBonusSnapshot(
  prestigeState: unknown,
  seasonNumber: number,
  pendingOffseasonChoice: boolean,
  /** Superclub 2.0: also after several last places in a row. */
  everySeason = false,
): LastPlaceBonusSnapshot {
  const state = normalizePrestigeState(prestigeState);
  const consecutive = state.consecutive_last_manager_seasons ?? 0;
  const eligible = canClaimLastPlaceBonus(state, seasonNumber);

  return {
    eligible,
    consecutive_last_seasons: consecutive,
    blocked_reason:
      !everySeason && !eligible && consecutive >= 2 && !isLastPlaceBonusEligible(state, seasonNumber)
        ? "consecutive_last"
        : null,
    pending_game_changer_choice: pendingOffseasonChoice,
  };
}

export function markLastPlaceBonusClaimed(state: PrestigeState, seasonNumber: number): PrestigeState {
  return {
    ...state,
    last_place_bonus_claimed_season: seasonNumber,
    last_place_bonus_season: null,
  };
}
