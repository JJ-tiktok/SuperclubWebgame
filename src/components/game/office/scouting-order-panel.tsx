"use client";

import { Binoculars } from "lucide-react";
import { placeScoutingOrderAction } from "@/app/games/actions/rules2";
import { formatMoney } from "@/components/game/lib/dashboard-helpers";
import { GameIds, PlayerChoiceCards, POSITION_LABELS } from "@/components/game/office/player-choice";
import { OfficeError } from "@/components/game/office/office-view";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { SCOUTING_ORDER_POSITIONS, SCOUTING_ORDER_POTENTIALS } from "@/lib/lobby/superclub2";
import type { LobbyClub, LobbySnapshot } from "@/lib/lobby/types";

/** Superclub 2.0: send the scouts out for a position and a minimum potential. */
export function ScoutingOrderPanel({ ownClub, snapshot }: { ownClub: LobbyClub; snapshot: LobbySnapshot }) {
  const rules2 = snapshot.rules2;
  if (!rules2 || snapshot.game.phase !== "off_season") return null;
  const offer = rules2.offers.find((entry) => entry.kind === "scouting_order");
  const fee = rules2.scouting_order.next_fee;
  const affordable = fee !== null && ownClub.money >= fee;
  const selectClass = "mt-1 h-11 w-full rounded-lg border border-[var(--sc-line-strong)] bg-[var(--sc-bg)] px-3 text-base";

  return (
    <Panel id="auftrag">
      <PanelHeader>
        <div>
          <PanelTitle>Scouting-Auftrag</PanelTitle>
          <PanelDescription>
            {offer
              ? `Deine Scouts sind zurück: ${POSITION_LABELS[offer.criteria.position ?? ""] ?? "Spieler"}, mindestens ${offer.criteria.min_potential} Sterne möglich. Wähle einen.`
              : fee === null
                ? "Deine Scouts haben in dieser Saisonpause keine Zeit mehr."
                : "Du gibst Position und Mindestpotenzial vor und bekommst drei Spieler zur Auswahl. Jeder weitere Auftrag in dieser Saisonpause kostet mehr."}
          </PanelDescription>
        </div>
        <Binoculars size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <div className="space-y-3">
        <OfficeError />
        {offer ? (
          <PlayerChoiceCards money={ownClub.money} offer={offer} snapshot={snapshot} />
        ) : fee !== null ? (
          <form action={placeScoutingOrderAction} className="grid items-end gap-3 sm:grid-cols-3">
            <GameIds snapshot={snapshot} />
            <label className="text-sm text-[var(--sc-muted)]">
              Position
              <select className={selectClass} defaultValue="ATT" name="position">
                {SCOUTING_ORDER_POSITIONS.map((position) => (
                  <option key={position} value={position}>
                    {POSITION_LABELS[position]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-[var(--sc-muted)]">
              Mindestpotenzial
              <select className={selectClass} defaultValue={SCOUTING_ORDER_POTENTIALS[0]} name="min_potential">
                {SCOUTING_ORDER_POTENTIALS.map((stars) => (
                  <option key={stars} value={stars}>
                    {stars} Sterne oder mehr
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={!affordable} type="submit">
              {affordable ? `Auftrag für ${formatMoney(fee)}` : `${formatMoney(fee)}: zu teuer`}
            </Button>
          </form>
        ) : null}
      </div>
    </Panel>
  );
}
