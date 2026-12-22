"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { PrestigeEarningGuide } from "@/components/game/prestige-earning-guide";
import { GameLengthPanel } from "@/components/lobby/game-length-panel";
import { PhilosophySelectionPanel } from "@/components/lobby/philosophy-selection-panel";
import { isPrestigeEnabled } from "@/lib/lobby/prestige";
import { getRulesetLabel } from "@/lib/lobby/ruleset";
import type { ActionResult, LobbyClub, LobbySnapshot } from "@/lib/lobby/types";

export function LobbySetupView({
  isHost,
  ownClub,
  snapshot,
}: {
  isHost: boolean;
  ownClub?: LobbyClub;
  snapshot: LobbySnapshot;
}) {
  const [status, setStatus] = useState<ActionResult | null>(null);
  const readyCount = snapshot.clubs.filter((club) => club.is_ready).length;
  const philosophyCount = snapshot.clubs.filter((club) => club.philosophy_id).length;
  const prestigeEnabled = isPrestigeEnabled(snapshot.game.settings);

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Lobby — Vorbereitung</PanelTitle>
            <PanelDescription>
              Wähle deine Vereinsphilosophie, markiere dich als fertig. Der Host startet den Draft, sobald alle
              Manager bereit sind und eine Philosophie gewählt haben.
            </PanelDescription>
          </div>
          <Users size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <div className="flex flex-wrap gap-2">
          <Badge tone="blue">{getRulesetLabel(snapshot.game.settings)}</Badge>
          {snapshot.game.settings.season_mode === "double_round_robin" ? <Badge>Hin- und Rückspiel</Badge> : null}
          <Badge tone={readyCount === snapshot.clubs.length ? "green" : "neutral"}>
            {readyCount}/{snapshot.clubs.length} bereit
          </Badge>
          <Badge tone={philosophyCount === snapshot.clubs.length ? "green" : "neutral"}>
            {philosophyCount}/{snapshot.clubs.length} Philosophien
          </Badge>
        </div>
      </Panel>

      {status && !status.ok ? (
        <div className="rounded-md border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-200">{status.error}</div>
      ) : null}
      {status?.ok ? (
        <div className="rounded-md border border-emerald-900 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          Philosophie gespeichert.
        </div>
      ) : null}

      <GameLengthPanel game={snapshot.game} isHost={isHost} />

      <PhilosophySelectionPanel
        clubs={snapshot.clubs}
        gameId={snapshot.game.id}
        onStatus={setStatus}
        ownClub={ownClub}
      />

      {prestigeEnabled ? <PrestigeEarningGuide compact settings={snapshot.game.settings} /> : null}
    </div>
  );
}
