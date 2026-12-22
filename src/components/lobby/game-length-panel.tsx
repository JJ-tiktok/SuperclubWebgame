"use client";

import { useActionState } from "react";
import { CalendarDays } from "lucide-react";
import { updateGameLengthAction } from "@/app/lobby/actions";
import { GameLengthFields } from "@/components/lobby/game-length-fields";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { getSeasonCap } from "@/lib/lobby/game-length";
import { getPrestigeTarget, isPrestigeEnabled } from "@/lib/lobby/prestige";
import type { ActionResult, LobbyGame } from "@/lib/lobby/types";

/** Lobby: the host sets how long the game runs, everybody else sees it. */
export function GameLengthPanel({ game, isHost }: { game: LobbyGame; isHost: boolean }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateGameLengthAction, null);
  const target = getPrestigeTarget(game.settings);
  const cap = getSeasonCap(game.settings);

  return (
    <Panel>
      <PanelHeader>
        <div>
          <PanelTitle>Spiellänge</PanelTitle>
          <PanelDescription>
            {isPrestigeEnabled(game.settings) ? `Prestigeziel ${target} · ` : ""}
            {cap ? `höchstens ${cap} ${cap === 1 ? "Saison" : "Saisons"}` : "kein Saisonlimit"}
          </PanelDescription>
        </div>
        <CalendarDays size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      {isHost ? (
        <form action={action} className="space-y-3">
          <input name="game_id" type="hidden" value={game.id} />
          <GameLengthFields
            defaultPrestigeTarget={target}
            defaultSeasonCap={cap}
            hideLegend
            key={`${target}-${cap}`}
            prestigeEnabled={isPrestigeEnabled(game.settings)}
            ruleset={game.settings?.ruleset}
          />
          {state ? (
            <p className={state.ok ? "text-sm text-emerald-300" : "text-sm text-red-300"} role="status">
              {state.ok ? state.message : state.error}
            </p>
          ) : null}
          <Button className="h-11" disabled={pending} type="submit">
            {pending ? "Speichert..." : "Spiellänge speichern"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-zinc-400">Der Host kann die Spiellänge bis zum Draft ändern.</p>
      )}
    </Panel>
  );
}
