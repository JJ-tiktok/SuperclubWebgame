/**
 * What a season brings in and costs. One formula for the booking at season end
 * and for the forecast in the UI, so both always show the same numbers.
 */
import type { ClubStatus } from "@/lib/game/types";
import { applyStatusTierUp, getPlacementReward, getStadiumIncome } from "@/lib/game/rules";

type StaffEffectLike = { type?: unknown; [key: string]: unknown };

const WAGE_PER_STAR = 1_000_000;

export function getWageMultiplier(staffEffects: StaffEffectLike[]) {
  return staffEffects
    .filter((effect) => effect.type === "wage_multiplier")
    .reduce((min, effect) => Math.min(min, Number(effect.factor ?? 1)), 1);
}

export function getSeasonWages(squadStars: number, wageMultiplier = 1) {
  return Math.round(squadStars * WAGE_PER_STAR * wageMultiplier);
}

export function calculateSeasonFinance(params: {
  managerCount: number;
  rank: number;
  /** Highest `factor` of the active stadium sponsor effects; 1 without one. */
  sponsorIncomeFactor?: number;
  squadStars: number;
  staffEffects: StaffEffectLike[];
  stadiumLevel: number;
  /** Status after overrides, before staff bonuses. */
  status: ClubStatus;
}) {
  const sum = (type: string, key: string) =>
    params.staffEffects.filter((effect) => effect.type === type).reduce((total, effect) => total + Number(effect[key] ?? 0), 0);
  const effectiveStatus = applyStatusTierUp(params.status, sum("status_tier_up", "tiers"));
  const stadiumIncome = Math.round(getStadiumIncome(params.stadiumLevel, effectiveStatus) * Math.max(1, params.sponsorIncomeFactor ?? 1));
  const placementReward = getPlacementReward(params.rank, params.managerCount);
  const staffIncomeBonus = sum("season_income_bonus", "amount");
  const wageMultiplier = getWageMultiplier(params.staffEffects);
  const wages = getSeasonWages(params.squadStars, wageMultiplier);
  const income = stadiumIncome + placementReward + staffIncomeBonus;
  return { effectiveStatus, stadiumIncome, placementReward, staffIncomeBonus, wageMultiplier, wages, income, net: income - wages };
}
