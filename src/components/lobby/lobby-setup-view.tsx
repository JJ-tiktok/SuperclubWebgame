"use client";

import { useState } from "react";
import { PrestigeEarningGuide } from "@/components/game/prestige-earning-guide";
import { GameLengthPanel } from "@/components/lobby/game-length-panel";
import { PhilosophySelectionPanel } from "@/components/lobby/philosophy-selection-panel";
import { RoomPanel } from "@/components/lobby/room-panel";
import { isPrestigeEnabled } from "@/lib/lobby/prestige";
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

  return (
    <div className="space-y-4">
      <RoomPanel game={snapshot.game} />

      {status && !status.ok ? (
        <p className="rounded-xl border border-[var(--sc-danger)]/50 bg-[var(--sc-danger)]/10 px-4 py-3 text-sm" role="alert">
          {status.error}
        </p>
      ) : null}

      <PhilosophySelectionPanel clubs={snapshot.clubs} gameId={snapshot.game.id} onStatus={setStatus} ownClub={ownClub} />
      <GameLengthPanel game={snapshot.game} isHost={isHost} />
      {isPrestigeEnabled(snapshot.game.settings) ? <PrestigeEarningGuide compact settings={snapshot.game.settings} /> : null}
    </div>
  );
}
