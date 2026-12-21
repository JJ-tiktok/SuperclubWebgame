"use client";

import { Trophy } from "lucide-react";
import { advanceContinentalRoundAction } from "@/app/games/actions/continental";
import { formatMoney } from "@/components/game/lib/dashboard-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import {
  CONTINENTAL_PRIZE_FINALIST,
  CONTINENTAL_PRIZE_SEMIFINAL,
  CONTINENTAL_PRIZE_WINNER,
  getContinentalRoundLabel,
} from "@/lib/lobby/continental-cup";
import { isFinalSeason } from "@/lib/lobby/phases";
import { getContinentalPrestige, isPrestigeEnabled } from "@/lib/lobby/prestige";
import type { ContinentalParticipantSnapshot, ContinentalTournamentSnapshot, LobbyClub, LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";
import { computeParticipantRecord, getOwnStatusHeadline } from "./continental-bracket-utils";

const PRIZE_MILESTONES = [
  { label: "Viertelfinale", amount: 0, run: { isWinner: false, eliminatedRound: 8 } },
  { label: "Halbfinale", amount: CONTINENTAL_PRIZE_SEMIFINAL, run: { isWinner: false, eliminatedRound: 4 } },
  { label: "Finale", amount: CONTINENTAL_PRIZE_FINALIST, run: { isWinner: false, eliminatedRound: 2 } },
  { label: "Sieg", amount: CONTINENTAL_PRIZE_WINNER, run: { isWinner: true, eliminatedRound: null } },
];

export function ContinentalStatusBanner({
  continental,
  isHost,
  ownParticipant,
  snapshot,
}: {
  continental: ContinentalTournamentSnapshot;
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  ownParticipant: ContinentalParticipantSnapshot | null;
  snapshot: LobbySnapshot;
}) {
  const currentRoundFixtures = continental.fixtures.filter((fixture) => fixture.round === continental.current_round);
  const completedCount = currentRoundFixtures.filter((fixture) => fixture.status === "completed").length;
  const currentRoundComplete =
    currentRoundFixtures.length > 0 && currentRoundFixtures.every((fixture) => fixture.status === "completed");
  const record = ownParticipant ? computeParticipantRecord(continental.fixtures, ownParticipant.id) : null;
  const isActive = ownParticipant?.eliminated_round == null && continental.status !== "completed";
  // The 32-team cup of older games starts with round 32.
  const format = continental.fixtures.some((fixture) => fixture.round === 32) ? "classic_32" : "manager_16";
  const milestones = PRIZE_MILESTONES.map((milestone) => ({
    ...milestone,
    prestige: isPrestigeEnabled(snapshot.game.settings) ? (getContinentalPrestige(format, milestone.run)?.points ?? 0) : 0,
  })).filter((milestone) => milestone.amount > 0 || milestone.prestige > 0);
  const headline = getOwnStatusHeadline(continental, ownParticipant);

  return (
    <Panel
      className={cn(
        "border-[var(--club-border)] bg-zinc-950/85",
        isActive && "shadow-[0_0_20px_rgba(16,185,129,0.12)]",
      )}
      id="status"
    >
      <PanelHeader>
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex h-16 w-16 shrink-0 items-center justify-center rounded-full border",
              isActive ? "border-emerald-500/60 bg-emerald-500/10" : "border-zinc-700 bg-zinc-900/70",
            )}
          >
            <Trophy className={cn("h-8 w-8", isActive ? "text-emerald-400" : "text-zinc-400")} aria-hidden />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-400">Continental Cup</p>
            <PanelTitle className="mt-1">{headline}</PanelTitle>
            <PanelDescription className="mt-1">
              Saison {continental.season_number} — Prämien bis {formatMoney(continental.prize_amount)}
            </PanelDescription>
          </div>
        </div>
        <Badge tone={continental.status === "completed" ? "green" : "blue"}>
          {continental.status === "completed"
            ? "Abgeschlossen"
            : `${completedCount}/${currentRoundFixtures.length} in ${getContinentalRoundLabel(continental.current_round)}`}
        </Badge>
      </PanelHeader>

      <div className={cn("mt-4 grid grid-cols-2 gap-2", milestones.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
        {milestones.map((milestone) => (
          <div
            className="rounded-md border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-center"
            key={milestone.label}
          >
            <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">{milestone.label}</p>
            {milestone.amount > 0 ? <p className="mt-0.5 text-sm font-semibold text-amber-300">{formatMoney(milestone.amount)}</p> : null}
            {milestone.prestige > 0 ? <p className="mt-0.5 text-sm font-semibold text-lime-300">+{milestone.prestige} Prestige</p> : null}
          </div>
        ))}
      </div>

      {record ? (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { label: "Siege", value: record.wins, tone: "text-emerald-400" },
            { label: "Unentschieden", value: record.draws, tone: "text-zinc-200" },
            { label: "Niederlagen", value: record.losses, tone: "text-rose-300" },
          ].map((item) => (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 px-1 py-3 text-center sm:p-4" key={item.label}>
              <p className="text-[11px] font-medium text-zinc-400 sm:text-xs">{item.label}</p>
              <p className={cn("mt-2 text-2xl font-bold", item.tone)}>{item.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {ownParticipant ? (
        <p className="mt-3 text-sm text-zinc-300">
          Dein Team:{" "}
          <span className="font-semibold text-zinc-50" title={ownParticipant.display_name}>
            {ownParticipant.display_name}
          </span>
        </p>
      ) : null}

      {isHost && continental.status !== "completed" && currentRoundComplete ? (
        <form action={advanceContinentalRoundAction} className="mt-4">
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <Button type="submit" variant="primary">
            Nächste Runde starten
          </Button>
        </form>
      ) : null}

      {continental.status === "completed" ? (
        <p className="mt-3 text-sm text-emerald-300">
          Turnier beendet.
          {isHost
            ? ` Nutze oben „Fortsetzen“, um ${isFinalSeason(snapshot.game.settings) ? "das Spiel abzurechnen" : "in die Saisonpause zu wechseln"}.`
            : " Der Host kann oben „Fortsetzen“ wählen."}
        </p>
      ) : null}
    </Panel>
  );
}
