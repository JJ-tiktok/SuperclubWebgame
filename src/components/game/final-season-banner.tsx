"use client";

import { Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getFinalSeasonNumber } from "@/lib/lobby/game-length";
import { getSeasonNumber, isFinalSeason } from "@/lib/lobby/phases";
import type { LobbyGame } from "@/lib/lobby/types";

export function FinalSeasonBanner({ game }: { game: LobbyGame }) {
  const finalSeason = getFinalSeasonNumber(game.settings);
  const seasonNumber = getSeasonNumber(game.settings);
  const isFinal = isFinalSeason(game.settings);
  if (game.phase === "lobby" || game.phase === "completed" || finalSeason === null || (!isFinal && finalSeason !== seasonNumber + 1)) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-amber-600/70 bg-gradient-to-r from-amber-950/90 via-amber-900/40 to-zinc-950/90 shadow-lg shadow-amber-950/30">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-500/50 bg-amber-500/15 text-amber-200">
            <Flag size={20} aria-hidden />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold text-amber-100">{isFinal ? "Finale Saison" : "Die nächste Saison ist die letzte"}</p>
              <Badge tone="amber">Saison {finalSeason}</Badge>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-amber-100/80">
              Nach Saison {finalSeason}
              {game.settings.continental_cup_enabled !== false && finalSeason % 2 === 0 ? " und dem Continental Cup" : ""} wird abgerechnet:
              Es gewinnt, wer dann das höchste Prestige hat.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
