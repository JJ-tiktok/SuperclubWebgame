"use client";

import Link from "next/link";
import { useState } from "react";
import { sellClubPlayerAction } from "@/app/games/actions/scouting";
import { formatMoney } from "@/components/game/lib/dashboard-helpers";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Button } from "@/components/ui/button";
import { getCardScoutingMoney, mapOwnedPlayerToCardData } from "@/lib/lobby/player-card-mapper";
import { isQualifiedTransferProfit } from "@/lib/lobby/prestige";
import { getClubPlayerDisplayName } from "@/lib/lobby/player-names";
import type { ClubPlayerSnapshot, LobbySnapshot } from "@/lib/lobby/types";
import { isNlzOriginPlayer } from "@/lib/lobby/youth-generator";
import { cn } from "@/lib/utils";

const ZONE_LABEL: Record<string, string> = { GK: "Tor", DEF: "Abwehr", MID: "Mittelfeld", ATT: "Angriff" };

function StatusLine({ owned, unavailable }: { owned: ClubPlayerSnapshot; unavailable: boolean }) {
  if (unavailable) return <span className="text-[var(--sc-amber)]">Gesperrt diese Saison</span>;
  if (owned.injured) return <span className="text-[var(--sc-danger)]">Verletzt</span>;
  if (owned.current_zone === "bench") return <span className="text-[var(--sc-muted)]">Bank</span>;
  return <span className="text-[var(--sc-lime)]">Stammelf · {ZONE_LABEL[owned.current_zone] ?? owned.current_zone}</span>;
}

/** An own player on the transfer market: card, what the sale brings, and a sale in two clicks. */
export function SellPlayerCard({
  contractPending,
  countsForGoal,
  owned,
  releaseMode,
  saleAllowed,
  salePaysNothing,
  snapshot,
  unavailable,
}: {
  contractPending: boolean;
  /** The club follows the philosophy that counts profitable sales. */
  countsForGoal: boolean;
  owned: ClubPlayerSnapshot;
  /** Too many players: letting someone go is required and pays nothing. */
  releaseMode: boolean;
  saleAllowed: boolean;
  salePaysNothing: boolean;
  snapshot: LobbySnapshot;
  unavailable: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const card = mapOwnedPlayerToCardData(owned);
  const payout = salePaysNothing ? 0 : getCardScoutingMoney(card.market);
  const paid = owned.purchase_price == null ? null : Number(owned.purchase_price);
  const profit = paid == null ? null : payout - paid;
  const name = getClubPlayerDisplayName(owned);

  return (
    <li className="flex min-w-0 flex-col">
      <PlayerCard disabled={owned.injured || unavailable} player={card} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
      <div className="mx-auto mt-2 flex w-full max-w-[250px] flex-1 flex-col">
        <p className="text-xs font-semibold">
          <StatusLine owned={owned} unavailable={unavailable} />
        </p>
        {paid == null ? null : (
          <p className="sc-num mt-1 text-xs text-[var(--sc-muted)]">
              Gekauft für {formatMoney(paid)}
              <span className={cn("block font-semibold", profit! > 0 ? "text-[var(--sc-lime)]" : profit! < 0 ? "text-[var(--sc-danger)]" : "")}>
                {profit! > 0 ? `${formatMoney(profit!)} Gewinn` : profit! < 0 ? `${formatMoney(-profit!)} Verlust` : "Ohne Gewinn"}
              </span>
              {countsForGoal && isQualifiedTransferProfit(payout, paid) && !isNlzOriginPlayer(owned.player.metadata) ? (
                <span className="block font-semibold text-[var(--sc-amber)]">Zählt für „Transfergenie“</span>
              ) : null}
          </p>
        )}
        <div className="mt-auto pt-2">
          {contractPending ? (
            <>
              <p className="text-xs text-[var(--sc-amber)]">Vertrag ausgelaufen: Entscheide erst, ob du verlängerst oder ihn ziehen lässt.</p>
              <Link
                className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--sc-line-strong)] px-3 text-sm font-semibold text-zinc-100 hover:bg-white/5"
                href={`/games/${snapshot.game.room_code}?view=office#contracts`}
              >
                Zum Vertrag
              </Link>
            </>
          ) : confirming ? (
            <form action={sellClubPlayerAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="club_player_id" type="hidden" value={owned.id} />
              <input name="return_view" type="hidden" value="transfer" />
              <p className="mb-1.5 text-xs text-zinc-200" role="status">
                {name} wirklich {releaseMode ? "entlassen" : "verkaufen"}?
              </p>
              <div className="grid grid-cols-[1fr_auto] gap-1.5">
                <Button autoFocus className="px-2" disabled={!saleAllowed} type="submit">
                  {releaseMode ? "Entlassen" : "Verkaufen"}
                </Button>
                <Button className="px-3" onClick={() => setConfirming(false)} type="button" variant="outline">
                  Nein
                </Button>
              </div>
            </form>
          ) : (
            <Button
              aria-label={releaseMode ? `${name} entlassen` : `${name} für ${formatMoney(payout)} verkaufen`}
              className="sc-num w-full px-2"
              disabled={!saleAllowed}
              onClick={() => setConfirming(true)}
              type="button"
              variant="outline"
            >
              {releaseMode ? (
                "Entlassen"
              ) : (
                <span className="flex flex-wrap justify-center gap-x-1.5 leading-tight">
                  <span>Verkaufen</span>
                  <span className="text-[var(--sc-lime)]">{formatMoney(payout)}</span>
                </span>
              )}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}
