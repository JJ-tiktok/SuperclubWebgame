"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { announceFinalSeasonAction } from "@/app/games/actions/lobby";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { checkAnnounceFinalSeason, getFinalSeasonNumber } from "@/lib/lobby/game-length";
import type { LobbyGame } from "@/lib/lobby/types";

/** Host: ends the game early by making the next season the last one. */
export function FinalSeasonControl({ game }: { game: LobbyGame }) {
  const [confirming, setConfirming] = useState(false);
  const check = checkAnnounceFinalSeason(game.phase, game.settings);
  const known = getFinalSeasonNumber(game.settings);

  return (
    <Panel id="letzte-saison">
      <PanelHeader>
        <div>
          <PanelTitle>Letzte Saison einleiten</PanelTitle>
          <PanelDescription>
            {check.ok
              ? `Für den Notfall: Saison ${check.season} wird die letzte, danach gewinnt das höchste Prestige.${known ? ` Bisher endet das Spiel spätestens nach Saison ${known}.` : ""}`
              : check.reason}
          </PanelDescription>
        </div>
        <Flag size={18} className="text-amber-300" aria-hidden />
      </PanelHeader>
      {!check.ok ? null : !confirming ? (
        <Button className="h-11" onClick={() => setConfirming(true)} type="button" variant="outline">
          <Flag size={16} aria-hidden />
          Letzte Saison einleiten
        </Button>
      ) : (
        <div className="rounded-md border border-amber-700/70 bg-amber-950/40 p-4">
          <p className="text-sm font-medium text-amber-100">Saison {check.season} wirklich zur letzten Saison machen?</p>
          <p className="mt-1 text-sm text-amber-100/75">Das gilt für alle Manager und lässt sich nicht zurücknehmen.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={announceFinalSeasonAction}>
              <input name="game_id" type="hidden" value={game.id} />
              <input name="room_code" type="hidden" value={game.room_code} />
              <Button className="h-11" type="submit">
                Ja, Saison {check.season} ist die letzte
              </Button>
            </form>
            <Button className="h-11" onClick={() => setConfirming(false)} type="button" variant="secondary">
              Abbrechen
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
