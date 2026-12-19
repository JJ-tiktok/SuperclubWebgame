"use client";

import {
  Banknote,
  CalendarDays,
  ClipboardList,
  Gavel,
  ListOrdered,
  Play,
  ShoppingCart,
  Trophy,
} from "lucide-react";
import {
  initializeDeadlineDayAction,
  passDeadlineBidAction,
  placeDeadlineBidAction,
  resolveDeadlineAuctionAction,
} from "@/app/games/actions/deadline";
import {
  formatMoney,
  formatSavedAt,
  getAuctionBadgeTone,
  getAuctionStatusLabel,
  getDeadlineBidTitle,
} from "@/components/game/lib/dashboard-helpers";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric, SmallInfo } from "@/components/game/shared/metric";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { DEADLINE_BID_STEP, DEADLINE_TURN_SECONDS, getMinimumNextBid } from "@/lib/lobby/deadline";
import {
  getCatalogMinimumBidFromPlayer,
  mapCatalogPlayerToCardData,
} from "@/lib/lobby/player-card-mapper";
import type {
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";

import { getPlayerPositionLabel } from "@/components/game/dashboard-shared";

export function DeadlineView({ isHost, ownClub, snapshot }: { isHost: boolean; ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const deadline = snapshot.deadline;
  const activeAuction = deadline?.active_auction ?? null;
  const currentClub = snapshot.clubs.find((club) => club.id === activeAuction?.current_bid_club_id);
  const highestBidClub = snapshot.clubs.find((club) => club.id === activeAuction?.winning_club_id);
  const isMyTurn = Boolean(ownClub && activeAuction?.current_bid_club_id === ownClub.id);
  const ownSquadSize = snapshot.club_overview?.squad.length ?? 0;
  const displayMinimumBid = activeAuction ? getCatalogMinimumBidFromPlayer(activeAuction.player) : 0;
  const nextBid = activeAuction ? getMinimumNextBid(activeAuction.current_amount, activeAuction.minimum_bid) : 0;
  const defaultBidMillions = Math.ceil(nextBid / DEADLINE_BID_STEP);
  const softTimerStarted = activeAuction?.turn_started_at ? formatSavedAt(activeAuction.turn_started_at) : "noch nicht gestartet";

  if (!ownClub || !deadline) {
    return (
      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Deadline Day</PanelTitle>
            <PanelDescription>Deadline-Day-Daten werden vorbereitet.</PanelDescription>
          </div>
          <Gavel size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  if (deadline.setup_error) {
    return (
      <Panel className="border-amber-900 bg-amber-950/30">
        <PanelHeader>
          <div>
            <PanelTitle>Deadline Day Setup</PanelTitle>
            <PanelDescription>{deadline.setup_error}</PanelDescription>
          </div>
          <Gavel size={18} className="text-amber-200" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  const allDone = deadline.auctions.length > 0 && deadline.completed_count >= deadline.auction_count;

  return (
    <div className="space-y-4">
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="deadline" />
      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="overview">
        <PanelHeader>
          <div>
            <PanelTitle>Deadline Day</PanelTitle>
            <PanelDescription>Reihum bieten, passen oder den Zuschlag mitnehmen.</PanelDescription>
          </div>
          <Gavel size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-4">
          <Metric detail="Saisonmarkt" icon={ClipboardList} label="Auktionen" value={`${deadline.completed_count}/${deadline.auction_count}`} />
          <Metric detail={isMyTurn ? "Du bist dran" : "aktueller Manager"} icon={ListOrdered} label="Am Zug" value={currentClub?.club_name ?? "Kein Turn"} />
          <Metric detail={`seit ${softTimerStarted}`} icon={CalendarDays} label="Soft Timer" value={`${DEADLINE_TURN_SECONDS}s`} />
          <Metric detail="Gebotsschritt" icon={Banknote} label="Naechstes Gebot" value={activeAuction ? formatMoney(nextBid) : "-"} />
        </div>
      </Panel>

      {deadline.auctions.length === 0 ? (
        <Panel className="border-[var(--club-border)] bg-zinc-950/85">
          <PanelHeader>
            <div>
              <PanelTitle>Markt vorbereiten</PanelTitle>
              <PanelDescription>Es werden {deadline.auction_count} zufaellige Spieler aus dem Pool gezogen.</PanelDescription>
            </div>
            <ShoppingCart size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          {isHost ? (
            <form action={initializeDeadlineDayAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <Button type="submit">
                <Play size={16} aria-hidden />
                Deadline Day initialisieren
              </Button>
            </form>
          ) : (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">
              Wartet darauf, dass der Host den Deadline Day vorbereitet.
            </div>
          )}
        </Panel>
      ) : null}

      {activeAuction ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]" id="active">
          <Panel className="border-[var(--club-border)] bg-zinc-950/85">
            <PanelHeader>
              <div>
                <PanelTitle>Aktive Auktion #{activeAuction.auction_index + 1}</PanelTitle>
                <PanelDescription>
                  Mindestpreis {formatMoney(displayMinimumBid)}
                  {highestBidClub ? ` - Hoechstgebot ${formatMoney(activeAuction.current_amount)} von ${highestBidClub.club_name}` : ""}
                </PanelDescription>
              </div>
              <Badge tone="green">aktiv</Badge>
            </PanelHeader>
            <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
              <div className="max-w-[220px]">
                <PlayerCard player={mapCatalogPlayerToCardData(activeAuction.player)} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
              </div>
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <SmallInfo label="Spieler" value={activeAuction.player.display_name} />
                  <SmallInfo label="Position" value={getPlayerPositionLabel(activeAuction.player)} />
                  <SmallInfo label="Mindestpreis" value={formatMoney(displayMinimumBid)} />
                  <SmallInfo label="Aktuelles Gebot" value={activeAuction.current_amount > 0 ? formatMoney(activeAuction.current_amount) : "Noch kein Gebot"} />
                </div>
                {isMyTurn ? (
                  <div className="rounded-md border border-lime-400/30 bg-lime-400/10 p-3">
                    <p className="text-sm font-semibold text-lime-100">Du bist am Zug</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                      <form action={placeDeadlineBidAction} className="contents">
                        <input name="game_id" type="hidden" value={snapshot.game.id} />
                        <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                        <input name="auction_id" type="hidden" value={activeAuction.id} />
                        <input
                          className="h-10 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-50 outline-none focus:border-[var(--club-color)]"
                          defaultValue={defaultBidMillions}
                          min={defaultBidMillions}
                          name="amount_millions"
                          type="number"
                        />
                        <Button disabled={ownClub.money < nextBid || ownSquadSize >= 23} title={getDeadlineBidTitle(ownClub.money, nextBid, ownSquadSize)} type="submit">
                          Bieten
                        </Button>
                      </form>
                      <form action={passDeadlineBidAction}>
                        <input name="game_id" type="hidden" value={snapshot.game.id} />
                        <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                        <input name="auction_id" type="hidden" value={activeAuction.id} />
                        <Button type="submit" variant="outline">
                          Passen
                        </Button>
                      </form>
                    </div>
                    <p className="mt-2 text-xs text-lime-100/75">Eingabe in Millionen, Gebotsschritt 1M.</p>
                  </div>
                ) : (
                  <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-sm text-zinc-400">
                    Wartet auf {currentClub?.club_name ?? "den naechsten Manager"}.
                  </div>
                )}
                {isHost && activeAuction.status === "resolving" ? (
                  <form action={resolveDeadlineAuctionAction}>
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="auction_id" type="hidden" value={activeAuction.id} />
                    <Button type="submit" variant="secondary">
                      Auktion synchronisieren
                    </Button>
                  </form>
                ) : null}
              </div>
            </div>
          </Panel>

          <Panel className="border-[var(--club-border)] bg-zinc-950/85">
            <PanelHeader>
              <div>
                <PanelTitle>Gebote</PanelTitle>
                <PanelDescription>Gepasste Manager fallen aus dieser Auktion raus.</PanelDescription>
              </div>
              <ListOrdered size={18} className="text-[var(--club-color)]" aria-hidden />
            </PanelHeader>
            <div className="space-y-2">
              {snapshot.clubs.map((club) => {
                const bid = activeAuction.bids.find((item) => item.club_id === club.id);
                const passed = activeAuction.passed_club_ids.includes(club.id);

                return (
                  <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={club.id}>
                    <span className="truncate text-sm font-medium text-zinc-100">{club.club_name}</span>
                    <Badge tone={activeAuction.current_bid_club_id === club.id ? "green" : passed ? "red" : bid?.amount ? "blue" : "neutral"}>
                      {activeAuction.current_bid_club_id === club.id ? "am Zug" : passed ? "passt" : bid?.amount ? formatMoney(Number(bid.amount)) : "wartet"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      ) : deadline.auctions.length > 0 ? (
        <Panel className="border-[var(--club-border)] bg-zinc-950/85">
          <PanelHeader>
            <div>
              <PanelTitle>{allDone ? "Deadline Day abgeschlossen" : "Keine aktive Auktion"}</PanelTitle>
              <PanelDescription>{allDone ? "Der Host kann die Phase fortsetzen." : "Der Host kann bei Bedarf die Auktionen synchronisieren."}</PanelDescription>
            </div>
            <Trophy size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
        </Panel>
      ) : null}

      {deadline.auctions.length > 0 ? <DeadlineAuctionList deadline={deadline} snapshot={snapshot} /> : null}
    </div>
  );
}

export function DeadlineAuctionList({ deadline, snapshot }: { deadline: NonNullable<LobbySnapshot["deadline"]>; snapshot: LobbySnapshot }) {
  const clubNames = new Map(snapshot.clubs.map((club) => [club.id, club.club_name]));

  return (
    <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="list">
      <PanelHeader>
        <div>
          <PanelTitle>Auktionsliste</PanelTitle>
          <PanelDescription>Spieler werden erst beim Aufrufen der Auktion enthüllt.</PanelDescription>
        </div>
        <ClipboardList size={18} className="text-[var(--club-color)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {deadline.auctions.map((auction) => {
          const hidden = auction.status === "scheduled" && auction.player.visibility === "hidden";
          return (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={auction.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {hidden ? (
                    <>
                      <p className="text-sm font-semibold text-zinc-500">#{auction.auction_index + 1} — noch verdeckt</p>
                      <p className="mt-1 text-xs text-zinc-700">Spieler wird beim Start der Auktion enthüllt</p>
                    </>
                  ) : (
                    <>
                      <p className="truncate text-sm font-semibold text-zinc-50">#{auction.auction_index + 1} {auction.player.display_name}</p>
                      <p className="mt-1 text-xs text-zinc-500">Min. {formatMoney(getCatalogMinimumBidFromPlayer(auction.player))}</p>
                    </>
                  )}
                </div>
                <Badge tone={getAuctionBadgeTone(auction.status)}>{getAuctionStatusLabel(auction.status)}</Badge>
              </div>
              {!hidden ? (
                <>
                  <div className="mt-3 max-w-[180px]">
                    <PlayerCard player={mapCatalogPlayerToCardData(auction.player)} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
                  </div>
                  <p className="mt-3 text-xs text-zinc-400">
                    {auction.winning_club_id
                      ? `${clubNames.get(auction.winning_club_id) ?? "Club"} — ${formatMoney(auction.current_amount)}`
                      : "Noch kein Zuschlag"}
                  </p>
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
