"use client";

import {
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
} from "@/components/game/lib/dashboard-helpers";
import { MoodBanner } from "@/components/game/art/game-art";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { HeadFigure } from "@/components/game/shared/metric";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { DEADLINE_BID_STEP, DEADLINE_TURN_SECONDS, getMinimumNextBid } from "@/lib/lobby/deadline";
import { MAX_SQUAD_SIZE } from "@/lib/game/rules";
import { ClubBadge } from "@/components/game/club-badge";
import { useState } from "react";
import {
  getCatalogMinimumBidFromPlayer,
  mapCatalogPlayerToCardData,
} from "@/lib/lobby/player-card-mapper";
import type {
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";


export function DeadlineView({ isHost, ownClub, snapshot }: { isHost: boolean; ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const deadline = snapshot.deadline;
  const activeAuction = deadline?.active_auction ?? null;
  const currentClub = snapshot.clubs.find((club) => club.id === activeAuction?.current_bid_club_id);
  const highestBidClub = snapshot.clubs.find((club) => club.id === activeAuction?.winning_club_id);
  const isMyTurn = Boolean(ownClub && activeAuction?.current_bid_club_id === ownClub.id);
  const ownSquadSize = snapshot.club_overview?.squad.length ?? 0;
  const displayMinimumBid = activeAuction ? getCatalogMinimumBidFromPlayer(activeAuction.player) : 0;
  const nextBid = activeAuction ? getMinimumNextBid(activeAuction.current_amount, activeAuction.minimum_bid) : 0;
  const softTimerStarted = activeAuction?.turn_started_at ? formatSavedAt(activeAuction.turn_started_at) : "noch nicht gestartet";

  if (!ownClub || !deadline) {
    return (
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Deadline Day</PanelTitle>
            <PanelDescription>Deadline-Day-Daten werden vorbereitet.</PanelDescription>
          </div>
          <Gavel size={18} className="text-[var(--club-text)]" aria-hidden />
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
      <div className="scroll-mt-24" id="overview">
        <MoodBanner
          mood="deadline-day"
          text={deadline.auctions.length === 0 ? "Die letzten Transfers vor dem Saisonstart. Gleich klingeln die Telefone." : allDone ? "Das Fenster ist zu. Kein Telefon klingelt mehr." : "Reihum bieten oder passen. Das höchste Gebot gewinnt."}
          title="Deadline Day"
        >
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <HeadFigure label="Dein Budget" value={formatMoney(ownClub.money)} />
            <HeadFigure label="Dein Kader" value={`${ownSquadSize} / ${MAX_SQUAD_SIZE}`} warn={ownSquadSize >= MAX_SQUAD_SIZE} />
            <HeadFigure label="Auktionen beendet" value={`${deadline.completed_count} / ${deadline.auction_count}`} />
            {activeAuction ? <HeadFigure label="Am Zug" value={isMyTurn ? "Du" : (currentClub?.club_name ?? "niemand")} warn={isMyTurn} /> : null}
          </dl>
        </MoodBanner>
      </div>

      {deadline.auctions.length === 0 ? (
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Transfermarkt vorbereiten</PanelTitle>
              <PanelDescription>Es werden {deadline.auction_count} zufällige Spieler aus dem Pool gezogen.</PanelDescription>
            </div>
            <ShoppingCart size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {isHost ? (
            <form action={initializeDeadlineDayAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <Button type="submit">
                <Play size={16} aria-hidden />
                Transfermarkt vorbereiten
              </Button>
            </form>
          ) : (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">
              Die Spielleitung bereitet den Transfermarkt vor. Danach kannst du bieten.
            </div>
          )}
        </Panel>
      ) : null}

      {activeAuction ? (
        <div className="grid scroll-mt-24 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]" id="active">
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>{activeAuction.player.display_name} unter dem Hammer</PanelTitle>
                <PanelDescription>
                  Auktion {activeAuction.auction_index + 1} von {deadline.auction_count}
                </PanelDescription>
              </div>
              <Badge tone="green">aktiv</Badge>
            </PanelHeader>
            <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)]">
              <div className="mx-auto w-full max-w-[200px] lg:mx-0 lg:max-w-[220px]">
                <PlayerCard player={mapCatalogPlayerToCardData(activeAuction.player)} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
              </div>
              <div className="min-w-0 space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sc-line)] bg-black/25 p-4">
                  <div>
                    <p className="text-sm text-[var(--sc-muted)]">{highestBidClub ? "Höchstgebot" : "Noch kein Gebot, Mindestpreis"}</p>
                    <p className="sc-num text-3xl font-black text-[var(--sc-lime)] sm:text-4xl">{formatMoney(highestBidClub ? activeAuction.current_amount : displayMinimumBid)}</p>
                    <p className="sc-num mt-1 text-xs text-[var(--sc-muted)]">Nächstes Gebot ab {formatMoney(nextBid)}</p>
                  </div>
                  {highestBidClub ? (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <ClubBadge clubColor={highestBidClub.club_color} clubName={highestBidClub.club_name} size="lg" />
                      <p className="max-w-28 text-xs font-semibold">{highestBidClub.id === ownClub.id ? "Du führst" : `${highestBidClub.club_name} führt`}</p>
                    </div>
                  ) : null}
                </div>
                {isMyTurn ? (
                  <DeadlineBidBox
                    auctionId={activeAuction.id}
                    gameId={snapshot.game.id}
                    key={`${activeAuction.id}:${activeAuction.current_amount}`}
                    money={ownClub.money}
                    nextBid={nextBid}
                    playerName={activeAuction.player.display_name}
                    roomCode={snapshot.game.room_code}
                    squadSize={ownSquadSize}
                  />
                ) : (
                  <div className="rounded-xl border border-[var(--sc-line)] bg-black/20 p-3 text-sm text-zinc-300">
                    {currentClub ? `${currentClub.club_name} ist am Zug.` : "Gleich ist der nächste Manager dran."}{" "}
                    {activeAuction.passed_club_ids.includes(ownClub.id)
                      ? "Du hast bei diesem Spieler gepasst."
                      : "Du kannst bieten, sobald du wieder dran bist."}
                  </div>
                )}
                <p className="text-xs text-[var(--sc-muted)]">
                  Richtwert {DEADLINE_TURN_SECONDS} Sekunden Bedenkzeit je Zug{activeAuction.turn_started_at ? ` · dieser Zug seit ${softTimerStarted}` : ""}. Es gibt keine automatische Frist.
                </p>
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

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Gebote</PanelTitle>
                <PanelDescription>Gepasste Manager fallen aus dieser Auktion raus.</PanelDescription>
              </div>
              <ListOrdered size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            <div className="space-y-2">
              {snapshot.clubs.map((club) => {
                const bid = activeAuction.bids.find((item) => item.club_id === club.id);
                const passed = activeAuction.passed_club_ids.includes(club.id);

                return (
                  <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={club.id}>
                    <span className="flex min-w-0 items-center gap-2">
                      <ClubBadge clubColor={club.club_color} clubName={club.club_name} size="sm" />
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {club.club_name}
                        {club.id === ownClub.id ? " (Du)" : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {activeAuction.current_bid_club_id === club.id ? <Badge tone="amber">am Zug</Badge> : null}
                      {passed ? <Badge tone="red">gepasst</Badge> : <span className="sc-num text-sm font-bold">{bid?.amount ? formatMoney(Number(bid.amount)) : "–"}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      ) : deadline.auctions.length > 0 ? (
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>{allDone ? "Deadline Day abgeschlossen" : "Keine aktive Auktion"}</PanelTitle>
              <PanelDescription>
                {allDone
                  ? "Alle Auktionen sind entschieden. Melde unter „Aufgaben“, dass du fertig bist."
                  : "Gerade läuft keine Auktion. Die Spielleitung kann die Auktionen synchronisieren."}
              </PanelDescription>
            </div>
            <Trophy size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
        </Panel>
      ) : null}

      {deadline.auctions.length > 0 ? <DeadlineAuctionList deadline={deadline} snapshot={snapshot} /> : null}
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="deadline" />
    </div>
  );
}

export function DeadlineAuctionList({ deadline, snapshot }: { deadline: NonNullable<LobbySnapshot["deadline"]>; snapshot: LobbySnapshot }) {
  const clubNames = new Map(snapshot.clubs.map((club) => [club.id, club.club_name]));

  return (
    <Panel id="list">
      <PanelHeader>
        <div>
          <PanelTitle>Auktionsliste</PanelTitle>
          <PanelDescription>Spieler werden erst beim Aufrufen der Auktion enthüllt.</PanelDescription>
        </div>
        <ClipboardList size={18} className="text-[var(--club-text)]" aria-hidden />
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
                      <p className="text-sm font-semibold text-zinc-500">#{auction.auction_index + 1}: noch verdeckt</p>
                      <p className="mt-1 text-xs text-zinc-500">Spieler wird beim Start der Auktion enthüllt</p>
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
                  <div className="mx-auto mt-3 max-w-[220px]">
                    <PlayerCard player={mapCatalogPlayerToCardData(auction.player)} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
                  </div>
                  <p className="mt-3 text-xs text-zinc-400">
                    {auction.winning_club_id
                      ? `${clubNames.get(auction.winning_club_id) ?? "Club"}, ${formatMoney(auction.current_amount)}`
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

/**
 * Bid or pass for the auction on the own turn. Keyed by the current amount, so a
 * new bid from someone else resets the field instead of sending a stale value.
 */
function DeadlineBidBox({
  auctionId,
  gameId,
  money,
  nextBid,
  playerName,
  roomCode,
  squadSize,
}: {
  auctionId: string;
  gameId: string;
  money: number;
  nextBid: number;
  playerName: string;
  roomCode: string;
  squadSize: number;
}) {
  const minMillions = Math.ceil(nextBid / DEADLINE_BID_STEP);
  const [millions, setMillions] = useState(String(minMillions));
  const amount = Math.trunc(Number(millions)) * DEADLINE_BID_STEP;
  const squadFull = squadSize >= MAX_SQUAD_SIZE;
  const problem = squadFull
    ? `Dein Kader ist voll (${MAX_SQUAD_SIZE} Spieler). Du kannst nur passen.`
    : money < nextBid
      ? `Dein Budget (${formatMoney(money)}) reicht nicht für das Mindestgebot. Du kannst nur passen.`
      : !Number.isFinite(amount) || amount < nextBid
        ? `Mindestens ${formatMoney(nextBid)} bieten.`
        : amount > money
          ? `Höchstens dein Budget: ${formatMoney(money)}.`
          : null;

  return (
    <div className="rounded-xl border border-[var(--sc-lime)]/60 bg-[var(--sc-lime)]/10 p-3">
      <p className="text-sm font-bold text-[var(--sc-lime)]">Du bist am Zug</p>
      <p className="mt-1 text-sm text-zinc-200">Biete für {playerName} oder steig aus dieser Auktion aus.</p>
      <form action={placeDeadlineBidAction} className="mt-3">
        <input name="game_id" type="hidden" value={gameId} />
        <input name="room_code" type="hidden" value={roomCode} />
        <input name="auction_id" type="hidden" value={auctionId} />
        <label className="block text-xs font-semibold text-[var(--sc-muted)]" htmlFor={`bid-${auctionId}`}>
          Dein Gebot in Millionen (Schritt 1 Mio.)
        </label>
        <div className="mt-1 flex gap-2">
          <button
            aria-label="1 Million weniger"
            className="h-11 w-11 shrink-0 rounded-lg border border-[var(--sc-line-strong)] text-lg font-bold text-zinc-100 disabled:opacity-40"
            disabled={Number(millions) <= minMillions}
            onClick={() => setMillions(String(Math.max(minMillions, Math.trunc(Number(millions)) - 1)))}
            type="button"
          >
            −
          </button>
          <input
            className="sc-num h-11 min-w-0 flex-1 rounded-lg border border-[var(--sc-line-strong)] bg-zinc-950 px-3 text-center text-base text-zinc-50"
            id={`bid-${auctionId}`}
            inputMode="numeric"
            min={minMillions}
            name="amount_millions"
            onChange={(event) => setMillions(event.target.value)}
            type="number"
            value={millions}
          />
          <button
            aria-label="1 Million mehr"
            className="h-11 w-11 shrink-0 rounded-lg border border-[var(--sc-line-strong)] text-lg font-bold text-zinc-100"
            onClick={() => setMillions(String(Math.max(minMillions, Math.trunc(Number(millions) || 0) + 1)))}
            type="button"
          >
            +
          </button>
        </div>
        {problem ? (
          <p className="mt-2 text-sm text-[var(--sc-amber)]" role="status">
            {problem}
          </p>
        ) : null}
        <Button className="mt-3 w-full" disabled={Boolean(problem)} type="submit">
          Für {formatMoney(Number.isFinite(amount) ? amount : nextBid)} bieten
        </Button>
      </form>
      <form action={passDeadlineBidAction} className="mt-2">
        <input name="game_id" type="hidden" value={gameId} />
        <input name="room_code" type="hidden" value={roomCode} />
        <input name="auction_id" type="hidden" value={auctionId} />
        <Button className="w-full" type="submit" variant="outline">
          Passen · bei {playerName} aussteigen
        </Button>
      </form>
    </div>
  );
}
