"use client";

import { useState } from "react";
import { resolvePlayerChoiceAction } from "@/app/games/actions/rules2";
import { PlayerArt } from "@/components/game/art/game-art";
import { formatMoney, formatStars } from "@/components/game/lib/dashboard-helpers";
import { ChemistryLinks } from "@/components/player-card/ChemistryLinks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LobbySnapshot, Rules2Snapshot } from "@/lib/lobby/types";

export const POSITION_LABELS: Record<string, string> = { GK: "Torwart", DEF: "Abwehr", MID: "Mittelfeld", ATT: "Angriff" };

export function GameIds({ snapshot }: { snapshot: LobbySnapshot }) {
  return (
    <>
      <input name="game_id" type="hidden" value={snapshot.game.id} />
      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
    </>
  );
}

/** Stars now and the ceiling, e.g. ★★★☆☆. */
export function StarRow({ max, stars }: { max: number; stars: number }) {
  const full = Math.trunc(stars);
  return (
    <span className="whitespace-nowrap text-base tracking-wide text-[var(--sc-amber)]">
      <span aria-hidden>
        {"★".repeat(full)}
        <span className="text-zinc-600">{"★".repeat(Math.max(0, Math.trunc(max) - full))}</span>
      </span>
      <span className="sr-only">
        {formatStars(stars)} von höchstens {formatStars(max)} Sternen
      </span>
    </span>
  );
}

type LinkSides = { link_left: boolean; link_right: boolean };

export function getLinkLabel({ link_left: left, link_right: right }: LinkSides) {
  if (left && right) return "Links auf beiden Seiten.";
  if (left) return "Link auf der linken Seite.";
  return right ? "Link auf der rechten Seite." : "Kein Link.";
}

/** Portrait with the yellow link marks on the sides where the player connects. `className` sets the size. */
export function LinkedPlayerArt({ className, player }: { className: string; player: LinkSides & { name: string; position: string | null } }) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <PlayerArt className="h-full w-full" name={player.name} position={player.position} />
      <ChemistryLinks enabled={player.link_left} side="left" size="sm" />
      <ChemistryLinks enabled={player.link_right} side="right" size="sm" />
    </div>
  );
}

/** Three players side by side: sign one, or none. The decision is final. */
export function PlayerChoiceCards({ money, offer, snapshot }: { money: number; offer: Rules2Snapshot["offers"][number]; snapshot: LobbySnapshot }) {
  const [confirmDecline, setConfirmDecline] = useState(false);
  const isOrder = offer.kind === "scouting_order";

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-3">
        {offer.candidates.map((candidate, index) => {
          const affordable = candidate.price <= money;
          return (
            <form action={resolvePlayerChoiceAction} className="flex flex-col rounded-xl border border-[var(--sc-line)] bg-black/20 p-3" key={`${offer.id}-${index}`}>
              <GameIds snapshot={snapshot} />
              <input name="offer_id" type="hidden" value={offer.id} />
              <input name="kind" type="hidden" value={offer.kind} />
              <div className="flex gap-4">
                <LinkedPlayerArt className="h-20 w-16" player={candidate} />
                <div className="min-w-0">
                  <p className="break-words font-semibold leading-tight text-zinc-50">{candidate.name}</p>
                  <p className="mt-0.5 text-sm text-[var(--sc-muted)]">{POSITION_LABELS[candidate.position] ?? candidate.position}</p>
                  <StarRow max={candidate.max_stars} stars={candidate.stars} />
                </div>
              </div>
              <p className="mt-3 flex-1 text-sm text-[var(--sc-muted)]">
                Startet mit {formatStars(candidate.stars)}, kann {formatStars(candidate.max_stars)} Sterne erreichen. {getLinkLabel(candidate)}
              </p>
              <Button className="mt-3 w-full" disabled={!affordable} name="choice" type="submit" value={String(index)}>
                {isOrder ? (affordable ? `Für ${formatMoney(candidate.price)} kaufen` : `${formatMoney(candidate.price)}: zu teuer`) : "Aufnehmen"}
              </Button>
            </form>
          );
        })}
      </div>
      <form action={resolvePlayerChoiceAction} className="mt-3 flex flex-wrap items-center gap-2">
        <GameIds snapshot={snapshot} />
        <input name="offer_id" type="hidden" value={offer.id} />
        <input name="kind" type="hidden" value={offer.kind} />
        {confirmDecline ? (
          <>
            <span className="text-sm text-[var(--sc-amber)]">Wirklich keinen der drei?</span>
            <Button name="choice" type="submit" value="none" variant="outline">
              Ja, auf alle verzichten
            </Button>
            <Button onClick={() => setConfirmDecline(false)} type="button" variant="ghost">
              Zurück
            </Button>
          </>
        ) : (
          <Button onClick={() => setConfirmDecline(true)} type="button" variant="ghost">
            Keinen nehmen
          </Button>
        )}
      </form>
    </div>
  );
}
