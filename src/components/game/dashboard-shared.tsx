"use client";

import {
  formatMoney,
  formatStars,
} from "@/components/game/lib/dashboard-helpers";
import { calculateLineupPower } from "@/lib/lobby/lineup-power";
import { applyDefaultGivenKeeperToLineupPowerPlayers } from "@/lib/lobby/lineup-assignments";
import { CPU_TIER_LABEL } from "@/lib/lobby/cpu-teams";
import {
  getClubPlayerDisplayName,
} from "@/lib/lobby/player-names";
import type {
  ClubPlayerSnapshot,
  CpuStrengthTier,
  DraftPlayerRow,
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";
import { getPositionLabel, type PlayerCardPosition } from "@/types/player-card";


export type LineupPowerSummary = {
  ATT: { base: number; chemistry: number; staffBonus: number; total: number };
  DEF: { base: number; chemistry: number; staffBonus: number; total: number };
  MID: { base: number; chemistry: number; staffBonus: number; total: number };
};

export function getManagerDone(club: LobbyClub, memberByClerkId: Map<string, LobbySnapshot["members"][number]>) {
  const member = memberByClerkId.get(club.clerk_user_id);

  return {
    done: member?.phase_done ?? club.is_ready,
    label: member?.phase_done || club.is_ready ? "fertig" : "wartet",
  };
}

export function getSortedSquadPlayers(squad: NonNullable<LobbySnapshot["club_overview"]>["squad"]) {
  return [...squad].sort((a, b) => {
    const stateDiff = getLineupStateRank(a.current_zone) - getLineupStateRank(b.current_zone);
    if (stateDiff !== 0) {
      return stateDiff;
    }

    const zoneDiff = getZoneRank(a.current_zone) - getZoneRank(b.current_zone);
    if (zoneDiff !== 0) {
      return zoneDiff;
    }

    const positionDiff = getPositionRank(a.player) - getPositionRank(b.player);
    if (positionDiff !== 0) {
      return positionDiff;
    }

    const starsDiff = Number(b.current_stars) - Number(a.current_stars);
    if (starsDiff !== 0) {
      return starsDiff;
    }

    return getClubPlayerDisplayName(a).localeCompare(getClubPlayerDisplayName(b), "de");
  });
}

export function getLineupStateRank(zone: string) {
  return zone === "bench" ? 1 : 0;
}

export function getZoneRank(zone: string) {
  const order: Record<string, number> = {
    GK: 0,
    DEF: 1,
    MID: 2,
    ATT: 3,
    bench: 4,
  };

  return order[zone] ?? 5;
}

export function getPositionRank(player: DraftPlayerRow) {
  const positions = (player.eligible_positions?.length ? player.eligible_positions : [player.position]) as PlayerCardPosition[];
  const order: Record<PlayerCardPosition, number> = {
    GK: 0,
    DEF: 1,
    MID: 2,
    ATT: 3,
  };

  return Math.min(...positions.map((position) => order[position] ?? 9));
}

export function getPlayerPositionLabel(player: DraftPlayerRow) {
  return getPositionLabel((player.eligible_positions?.length ? player.eligible_positions : [player.position]) as PlayerCardPosition[]);
}

export function formatTransferPlayerMeta(player: ClubPlayerSnapshot | null | undefined): string {
  if (!player) {
    return "–";
  }

  return `${getPlayerPositionLabel(player.player)} · ${formatStars(Number(player.current_stars))}`;
}

export function formatEffects(effects: unknown[]) {
  if (!effects.length) {
    return "Keine Effekte hinterlegt.";
  }

  return effects
    .map((effect) => {
      if (!effect || typeof effect !== "object") {
        return "Effekt";
      }

      const type = "type" in effect ? String(effect.type) : "Effekt";
      return type.replaceAll("_", " ");
    })
    .join(", ");
}

export function describeStaffEffects(effects: unknown[]): string {
  if (!Array.isArray(effects) || effects.length === 0) return "Keine Effekte.";
  return effects
    .map((e) => {
      if (!e || typeof e !== "object") return "Effekt";
      const eff = e as Record<string, unknown>;
      const fmt = (v: unknown) => formatMoney(Number(v));
      switch (eff.type) {
        case "zone_bonus": return `+${eff.stars} ${String(eff.zone)}`;
        case "dice_zone_bonus": return `+${eff.stars} Wuerfelbonus (je Drittel)`;
        case "captain_boost_extra": return `+${eff.stars} Captain-Boost`;
        case "wage_multiplier": return `Gehaelter ×${eff.factor}`;
        case "auction_discount": return `${fmt(eff.amount)} Rabatt (Deadline Day)`;
        case "scouting_extra_cards": return `+${eff.cards} Scouting-Karte(n)`;
        case "season_income_bonus": return `+${fmt(eff.amount)} pro Saison`;
        case "investment_action_bonus": return `+${eff.extra} Investment-Aktion`;
        case "attractiveness_bonus": return `+${eff.stars} Attraktivitaet`;
        case "status_tier_up": return `+${eff.tiers} Statusstufe (Stadion & Attraktivitaet)`;
        case "chemistry_multiplier": return `Chemie-Bonus ×${eff.factor}`;
        case "training_player_bonus": return `+${eff.players} Trainingsplatz`;
        case "new_signing_star_bonus": return `+${eff.stars} Stern auf neue Zugaenge`;
        case "injury_heal_manual": return `${eff.perMatchday} Heilung/Spieltag`;
        case "draw_reroll": return `Unentschieden: neu wuerfeln (${eff.threshold}+ = Sieg)`;
        default: return String(eff.type).replaceAll("_", " ");
      }
    })
    .join(" · ");
}

export function getOwnLineupPowerSummary(snapshot: LobbySnapshot, ownClub?: LobbyClub): LineupPowerSummary | null {
  const squad = snapshot.club_overview?.squad;

  if (!squad) {
    return null;
  }

  const staffEffects = (snapshot.club_overview?.staff ?? []).flatMap(
    (s) => s.card.effects as Array<{ type: string; zone?: string; stars?: number }>,
  );

  const captain =
    ownClub?.captain_club_player_id
      ? {
          clubPlayerId: ownClub.captain_club_player_id,
          boost: Math.max(0, Math.trunc(Number(ownClub.captain_boost_rank ?? 0))),
        }
      : null;

  return calculateLineupPower(
    applyDefaultGivenKeeperToLineupPowerPlayers(
      squad
        .filter((owned) => !owned.injured && owned.current_zone !== "bench")
        .map((owned) => ({
          id: owned.id,
          chemistry_left: owned.player.chemistry_left,
          chemistry_right: owned.player.chemistry_right,
          current_stars: owned.current_stars,
          current_zone: owned.current_zone,
          injured: owned.injured,
          lineup_slot: owned.lineup_slot,
          position: owned.player.position,
          positions: owned.player.eligible_positions?.length
            ? owned.player.eligible_positions
            : owned.player.position
              ? [owned.player.position]
              : undefined,
        })),
      squad,
    ),
    staffEffects,
    captain,
  );
}

export function CpuStrengthBadge({ tier }: { tier: CpuStrengthTier }) {
  const label = CPU_TIER_LABEL[tier];
  const className =
    tier === "stark"
      ? "border-rose-500/50 text-rose-200"
      : tier === "mittel"
        ? "border-amber-500/50 text-amber-200"
        : "border-zinc-600 text-zinc-300";
  return (
    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${className}`}>
      {label}
    </span>
  );
}
