"use client";

import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Gavel,
  ShoppingCart,
  Target,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  acceptPoachRequestAction,
  cancelPoachRequestAction,
  createPoachRequestAction,
  declinePoachRequestAction,
} from "@/app/games/actions/poach";
import {
  acceptTransferOfferAction,
  cancelTransferOfferAction,
  counterTransferOfferAction,
  declineTransferOfferAction,
} from "@/app/games/actions/transfers";
import {
  formatMoney,
  formatSavedAt,
  getScoutingCheckLabel,
} from "@/components/game/lib/dashboard-helpers";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { SellPlayerCard } from "@/components/game/transfer/sell-player-card";
import { MoodBanner } from "@/components/game/art/game-art";
import { ClubBadge } from "@/components/game/club-badge";
import { FilterChip, playsFilteredPosition, SQUAD_POSITION_FILTERS, type SquadPositionFilter } from "@/components/game/shared/filter-chip";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { resolvePoachAttractivenessStars } from "@/lib/lobby/club-status";
import { MAX_SQUAD_SIZE } from "@/lib/game/rules";
import {
  isOffseasonTransfersBlocked,
  canSellClubPlayer,
  isOffseasonPhase,
} from "@/lib/lobby/scouting";
import {
  getCardScoutingMoney,
  getCardTransferMoney,
  mapOwnedPlayerToCardData,
} from "@/lib/lobby/player-card-mapper";
import {
  getClubPlayerDisplayName,
} from "@/lib/lobby/player-names";
import { SQUAD_SORT_OPTIONS, sortSquad, type SquadSortKey, type SquadSortValues } from "@/lib/lobby/squad-sort";
import { MANAGER_TRANSFER_DEPARTURE_LIMIT } from "@/lib/lobby/transfers";
import { isPlayerUnavailableForSeason, getPoachMinimumBidMillions, getPoachReasonLabel, resolvePoachMinimumBid } from "@/lib/lobby/poach";
import type {
  ClubPlayerSnapshot,
  LobbyClub,
  LobbySnapshot,
  PoachRequestSnapshot,
  TransferOfferSnapshot,
} from "@/lib/lobby/types";

import { formatTransferPlayerMeta } from "@/components/game/dashboard-shared";
import { cn } from "@/lib/utils";

type TransferTab = "sell" | "offers" | "poach";

/** Figure in the head of the market. */
function HeadFigure({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/45 px-3 py-2 backdrop-blur-sm sm:px-4">
      <dt className="text-xs text-zinc-300">{label}</dt>
      <dd className={cn("sc-num text-base font-extrabold sm:text-xl", warn ? "text-[var(--sc-amber)]" : "text-white")}>{value}</dd>
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-[var(--sc-line-strong)] bg-black/15 px-4 py-6 text-center text-sm text-[var(--sc-muted)]">{children}</div>;
}

export function TransferMarketView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const searchParams = useSearchParams();
  const [positionFilter, setPositionFilter] = useState<SquadPositionFilter>("all");
  const [chosenTab, setChosenTab] = useState<TransferTab | null>(null);
  const [sort, setSort] = useState<{ key: SquadSortKey; ascending: boolean }>({ key: "position", ascending: false });
  const poachError = searchParams.get("poach_error");
  const poachSuccess = searchParams.get("poach_success") === "1";
  const overview = snapshot.club_overview;
  const transferMarket = snapshot.transfer_market;

  if (!ownClub || !overview) {
    return (
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Transfermarkt</PanelTitle>
            <PanelDescription>Transferdaten werden geladen.</PanelDescription>
          </div>
          <ShoppingCart size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  const salesCount = overview.sales_count;
  const squadSize = overview.squad.length;
  const squadOverCapacity = squadSize > MAX_SQUAD_SIZE;
  const getSortValues = (owned: ClubPlayerSnapshot): SquadSortValues => {
    const { market } = mapOwnedPlayerToCardData(owned);
    const salePayout = squadOverCapacity ? 0 : getCardScoutingMoney(market);
    return {
      position: owned.player.position,
      stars: Number(owned.current_stars),
      marketValue: getCardTransferMoney(market),
      salePayout,
      profit: owned.purchase_price != null ? salePayout - Number(owned.purchase_price) : null,
    };
  };
  const isOffseason = isOffseasonPhase(snapshot.game.phase);
  const saleCheck = canSellClubPlayer({ isOffseason, salesCount, squadSize });
  const isReleaseMode = saleCheck.ok && saleCheck.mode === "release";
  const transfersBlocked = isOffseasonTransfersBlocked(overview.pending_effects ?? [], snapshot.game.phase);
  const managerDeparturesCount = transferMarket?.manager_departures_count ?? 0;
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const poachingEnabled = isOffseason && !transfersBlocked && !transferMarket?.poach_setup_error;
  const ownPoachAttractiveness =
    transferMarket?.attractiveness_stars ?? resolvePoachAttractivenessStars(ownClub, seasonNumber);
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;
  // The server refuses these sales until the manager has renewed or let the player go.
  const pendingContractIds = new Set(
    (snapshot.rules2?.contracts ?? []).filter((contract) => contract.state === "pending").map((contract) => contract.club_player_id),
  );

  const incomingCount = (transferMarket?.incoming_offers.length ?? 0) + (transferMarket?.incoming_poach_requests.length ?? 0);
  const outgoingCount = (transferMarket?.outgoing_offers.length ?? 0) + (transferMarket?.outgoing_poach_requests.length ?? 0);
  const poachableCount = poachingEnabled ? (transferMarket?.poachable_clubs ?? []).reduce((sum, entry) => sum + entry.players.length, 0) : 0;
  // Until the manager picks a tab: whatever is waiting for an answer comes first.
  const tab: TransferTab = chosenTab ?? (poachError || poachSuccess ? "poach" : incomingCount > 0 ? "offers" : "sell");
  const tabs: Array<{ count: number; key: TransferTab; label: string }> = [
    { count: squadSize, key: "sell", label: "Verkaufen" },
    { count: incomingCount + outgoingCount, key: "offers", label: "Angebote" },
    { count: poachableCount, key: "poach", label: "Abwerben" },
  ];
  const visibleSquad = sortSquad(
    overview.squad.filter((owned) => playsFilteredPosition(owned.player, positionFilter)),
    getSortValues,
    sort.key,
    sort.ascending,
  );

  return (
    <div className="space-y-4">
      {poachError ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Abwerbung nicht möglich: {getPoachReasonLabel(poachError)}
        </div>
      ) : null}
      {poachSuccess ? (
        <div className="rounded-md border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-100">
          Abwerbungsangebot wurde gesendet.
        </div>
      ) : null}
      <MoodBanner
        mood="transfer"
        text={
          transfersBlocked
            ? "Eine Karte sperrt gerade alle Transfers."
            : isOffseason
              ? "Der Markt ist offen. Verkaufe, verhandle oder wirb der Konkurrenz einen Star ab."
              : "Der Markt ist zu. In der Saisonpause geht es weiter."
        }
        title="Transfermarkt"
      >
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <HeadFigure label="Budget" value={formatMoney(overview.finance.money)} />
          <HeadFigure label="Kader" value={`${squadSize} / ${MAX_SQUAD_SIZE}`} warn={squadOverCapacity} />
          <HeadFigure label="Verkäufe" value={`${salesCount} / 2`} warn={salesCount >= 2} />
          <HeadFigure label="An Manager" value={`${managerDeparturesCount} / ${MANAGER_TRANSFER_DEPARTURE_LIMIT}`} warn={managerDeparturesCount >= MANAGER_TRANSFER_DEPARTURE_LIMIT} />
        </dl>
      </MoodBanner>

      <div aria-label="Bereiche im Transfermarkt" className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--sc-line)] bg-black/30 p-1" role="group">
        {tabs.map((item) => (
          <button
            aria-pressed={tab === item.key}
            className={cn(
              "flex min-h-12 items-center justify-center gap-1 rounded-xl px-1 text-[13px] font-bold transition sm:gap-2 sm:text-base",
              tab === item.key ? "bg-[var(--sc-lime)] text-[var(--sc-lime-ink)]" : "text-zinc-200 hover:bg-white/5",
            )}
            key={item.key}
            onClick={() => setChosenTab(item.key)}
            type="button"
          >
            {item.label}
            {item.count > 0 ? (
              <span
                className={cn(
                  "sc-num rounded-full px-1.5 py-0.5 text-xs sm:px-2",
                  tab === item.key ? "bg-black/15" : item.key === "offers" && incomingCount > 0 ? "bg-[var(--sc-amber)] text-black" : "bg-white/10",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {transferMarket?.setup_error ? (
        <Panel className="border-amber-700 bg-amber-950/25">
          <PanelHeader>
            <div>
              <PanelTitle>Manager-Transfers nicht bereit</PanelTitle>
              <PanelDescription>{transferMarket.setup_error}</PanelDescription>
            </div>
            <Gavel size={18} className="text-amber-200" aria-hidden />
          </PanelHeader>
        </Panel>
      ) : null}

      {tab === "sell" ? (
        <Panel id="pool">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <PanelTitle>Wen gibst du ab?</PanelTitle>
              <PanelDescription>
                {squadOverCapacity
                  ? `Dein Kader ist zu groß: ${squadSize - MAX_SQUAD_SIZE} Entlassung(en) nötig. Dafür gibt es kein Geld.`
                  : saleCheck.ok
                    ? "Das Geld ist sofort da, der Spieler sofort weg."
                    : getScoutingCheckLabel(saleCheck)}
              </PanelDescription>
            </div>
            {overview.squad.length > 1 ? (
              <div className="flex items-center gap-2">
                <label className="text-sm text-[var(--sc-muted)]" htmlFor="pool-sort">Sortieren</label>
                <select
                  className="h-11 rounded-lg border border-[var(--sc-line-strong)] bg-[var(--sc-bg)] px-3 text-sm font-semibold text-zinc-100"
                  id="pool-sort"
                  onChange={(event) => setSort({ key: event.target.value as SquadSortKey, ascending: false })}
                  value={sort.key}
                >
                  {SQUAD_SORT_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {sort.key !== "position" ? (
                  <button
                    aria-label={sort.ascending ? "Niedrigste zuerst, umdrehen" : "Höchste zuerst, umdrehen"}
                    className="grid h-11 w-11 place-items-center rounded-lg border border-[var(--sc-line-strong)] hover:bg-white/5"
                    onClick={() => setSort({ ...sort, ascending: !sort.ascending })}
                    type="button"
                  >
                    {sort.ascending ? <ArrowUp className="h-4 w-4" aria-hidden /> : <ArrowDown className="h-4 w-4" aria-hidden />}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          {overview.squad.length === 0 ? (
            <EmptyNote>Noch keine Spieler im Kader.</EmptyNote>
          ) : (
            <>
              <div aria-label="Nach Position filtern" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group">
                {SQUAD_POSITION_FILTERS.map((filter) => (
                  <FilterChip
                    active={positionFilter === filter.key}
                    count={overview.squad.filter((owned) => playsFilteredPosition(owned.player, filter.key)).length}
                    key={filter.key}
                    label={filter.label}
                    onClick={() => setPositionFilter(filter.key)}
                  />
                ))}
              </div>
              {visibleSquad.length === 0 ? <EmptyNote>Auf dieser Position hast du niemanden.</EmptyNote> : null}
              <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 xl:grid-cols-4 2xl:grid-cols-5">
                {visibleSquad.map((owned) => (
                  <SellPlayerCard
                    contractPending={pendingContractIds.has(owned.id)}
                    countsForGoal={ownClub.philosophy_id === "transfergenie"}
                    key={owned.id}
                    owned={owned}
                    releaseMode={isReleaseMode}
                    saleAllowed={saleCheck.ok}
                    salePaysNothing={squadOverCapacity}
                    snapshot={snapshot}
                    unavailable={isPlayerUnavailableForSeason(seasonNumber, owned.unavailable_until_season)}
                  />
                ))}
              </ul>
            </>
          )}
        </Panel>
      ) : null}

      {tab === "offers" ? (
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel id="incoming">
          <PanelHeader>
            <div>
              <PanelTitle>Eingehende Angebote</PanelTitle>
              <PanelDescription>Akzeptiere oder lehne offene Anfragen anderer Manager ab.</PanelDescription>
            </div>
            <Gavel size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {!transferMarket || transferMarket.incoming_offers.length === 0 ? (
            <EmptyNote>Keine eingehenden Angebote.</EmptyNote>
          ) : (
            <div className="space-y-3">
              {transferMarket.incoming_offers.map((offer) => (
                <TransferOfferCard direction="incoming" key={offer.id} offer={offer} snapshot={snapshot} />
              ))}
            </div>
          )}
        </Panel>
        <Panel id="outgoing">
          <PanelHeader>
            <div>
              <PanelTitle>Ausgehende Anfragen</PanelTitle>
              <PanelDescription>Offene Angebote, die du zurückziehen kannst.</PanelDescription>
            </div>
            <ShoppingCart size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {!transferMarket || transferMarket.outgoing_offers.length === 0 ? (
            <EmptyNote>
              Du hast gerade nichts angefragt.
              <Link className="mt-3 flex min-h-11 items-center justify-center font-semibold text-[var(--sc-lime)] underline-offset-4 hover:underline" href={`/games/${snapshot.game.room_code}?view=squad`}>
                Kader der Konkurrenz ansehen
              </Link>
            </EmptyNote>
          ) : (
            <div className="space-y-3">
              {transferMarket.outgoing_offers.map((offer) => (
                <TransferOfferCard direction="outgoing" key={offer.id} offer={offer} snapshot={snapshot} />
              ))}
            </div>
          )}
        </Panel>
      </div>

      ) : null}

      {tab === "sell" ? null : transferMarket?.poach_setup_error ? (
        <Panel className="border-amber-700 bg-amber-950/25">
          <PanelHeader>
            <div>
              <PanelTitle>Abwerbungen nicht bereit</PanelTitle>
              <PanelDescription>{transferMarket.poach_setup_error}</PanelDescription>
            </div>
            <Target size={18} className="text-amber-200" aria-hidden />
          </PanelHeader>
        </Panel>
      ) : (
        <>
          {tab === "poach" ? (
          <Panel id="poaching-panel">
            <PanelHeader>
              <div>
                <PanelTitle>Unzufriedene Stars der Konkurrenz</PanelTitle>
                <PanelDescription>
                  Wer besser ist als sein Verein, will weg, aber nur zu einem Verein, der zu ihm passt. Du lockst Spieler mit bis zu {ownPoachAttractiveness} Sternen. Pro Saison ein Angebot je Verein.
                </PanelDescription>
              </div>
              <Target size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            {!poachingEnabled ? (
              <EmptyNote>Abwerbungen sind aktuell nicht möglich.</EmptyNote>
            ) : !transferMarket || transferMarket.poachable_clubs.length === 0 ? (
              <EmptyNote>Aktuell keine abwerbbaren Spieler bei anderen Managern.</EmptyNote>
            ) : (
              <div className="space-y-4">
                {transferMarket.poachable_clubs.map((entry) => (
                  <div
                    className="overflow-hidden rounded-xl border border-zinc-800 bg-black/20"
                    key={entry.club.id}
                  >
                    <div
                      className="h-1"
                      style={{ backgroundColor: entry.club.club_color ?? "#3f3f46" }}
                    />
                    <div className="p-3">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <ClubBadge clubColor={entry.club.club_color} clubName={entry.club.club_name} size="sm" />
                          <div>
                            <p className="font-semibold text-zinc-100">{entry.club.club_name}</p>
                            <p className="text-xs text-zinc-500">
                              {entry.club.manager_name} · Status {entry.attractiveness_stars} Sterne
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {entry.players.map((player) => (
                          <PoachPlayerOfferCard
                            archetypesEnabled={archetypesEnabled}
                            buyerMoney={overview.finance.money}
                            key={player.id}
                            player={player}
                            sellerAttractivenessStars={entry.attractiveness_stars}
                            snapshot={snapshot}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          ) : null}

          {tab === "offers" ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel id="poach-incoming">
              <PanelHeader>
                <div>
                  <PanelTitle>Eingehende Abwerbungen</PanelTitle>
                  <PanelDescription>Ablehnung sperrt den Spieler für die kommende Saison auf der Bank.</PanelDescription>
                </div>
                <Gavel size={18} className="text-[var(--club-text)]" aria-hidden />
              </PanelHeader>
              {!transferMarket || transferMarket.incoming_poach_requests.length === 0 ? (
                <EmptyNote>Keine eingehenden Abwerbungen.</EmptyNote>
              ) : (
                <div className="space-y-3">
                  {transferMarket.incoming_poach_requests.map((request) => (
                    <PoachRequestCard
                      archetypesEnabled={archetypesEnabled}
                      direction="incoming"
                      key={request.id}
                      request={request}
                      snapshot={snapshot}
                    />
                  ))}
                </div>
              )}
            </Panel>
            <Panel id="poach-outgoing">
              <PanelHeader>
                <div>
                  <PanelTitle>Ausgehende Abwerbungen</PanelTitle>
                  <PanelDescription>Offene Anfragen an schwächer eingestufte Vereine. Pro Saison nur ein Zielspieler pro Gegner-Verein.</PanelDescription>
                </div>
                <Target size={18} className="text-[var(--club-text)]" aria-hidden />
              </PanelHeader>
              {!transferMarket || transferMarket.outgoing_poach_requests.length === 0 ? (
                <EmptyNote>Keine ausgehenden Abwerbungen.</EmptyNote>
              ) : (
                <div className="space-y-3">
                  {transferMarket.outgoing_poach_requests.map((request) => (
                    <PoachRequestCard
                      archetypesEnabled={archetypesEnabled}
                      direction="outgoing"
                      key={request.id}
                      request={request}
                      snapshot={snapshot}
                    />
                  ))}
                </div>
              )}
            </Panel>
          </div>
          ) : null}
        </>
      )}
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="transfer" />
    </div>
  );
}

export function PoachPlayerOfferCard({
  archetypesEnabled,
  buyerMoney,
  player,
  sellerAttractivenessStars,
  snapshot,
}: {
  archetypesEnabled: boolean;
  buyerMoney: number;
  player: ClubPlayerSnapshot;
  sellerAttractivenessStars: number;
  snapshot: LobbySnapshot;
}) {
  const card = mapOwnedPlayerToCardData(player);
  const minimumBid = resolvePoachMinimumBid(player);
  const minimumBidMillions = getPoachMinimumBidMillions(minimumBid);
  const canAfford = buyerMoney >= minimumBid;

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-950/70 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Badge tone="amber">Unzufrieden</Badge>
        <p className="text-[10px] text-zinc-500">
          Über Status {sellerAttractivenessStars} beim Gegner
        </p>
      </div>
      <div className="mt-3">
        <PlayerCard
          disabled={player.injured}
          player={card}
          showArchetypes={archetypesEnabled}
          variant="draft"
        />
        <p className="mt-2 text-xs text-zinc-400">{formatTransferPlayerMeta(player)}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-900/50 px-3 py-2">
        <p className="text-xs text-zinc-400">Mindestgebot</p>
        <p className="text-sm font-semibold text-lime-300">{formatMoney(minimumBid)}</p>
      </div>
      <form action={createPoachRequestAction} className="mt-3 flex flex-wrap items-end gap-2">
        <input name="game_id" type="hidden" value={snapshot.game.id} />
        <input name="room_code" type="hidden" value={snapshot.game.room_code} />
        <input name="target_club_player_id" type="hidden" value={player.id} />
        <label className="grid flex-1 gap-1 text-xs text-zinc-400 sm:min-w-[140px]">
          Gebot (Mio.)
          <input
            className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-sm text-zinc-100 outline-none focus:border-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
            defaultValue={minimumBidMillions}
            disabled={!canAfford}
            min={minimumBidMillions}
            name="cash_amount_millions"
            step={1}
            type="number"
          />
        </label>
        <Button className="gap-1.5" disabled={!canAfford} size="sm" type="submit" variant="primary">
          <Target size={14} aria-hidden />
          {canAfford ? "Abwerben" : "Zu wenig Geld"}
        </Button>
      </form>
    </div>
  );
}

export function PoachRequestCard({
  archetypesEnabled,
  direction,
  request,
  snapshot,
}: {
  archetypesEnabled: boolean;
  direction: "incoming" | "outgoing";
  request: PoachRequestSnapshot;
  snapshot: LobbySnapshot;
}) {
  const targetPlayer = request.target_club_player;
  const targetName = targetPlayer ? getClubPlayerDisplayName(targetPlayer) : "Spieler";
  const counterparty = direction === "incoming" ? request.from_club.club_name : request.to_club.club_name;

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-zinc-50">{targetName}</p>
          <p className="mt-1 text-xs text-zinc-500">
            {direction === "incoming" ? "Anfrage von" : "Anfrage an"} {counterparty}
          </p>
          <p className="mt-1 text-xs text-zinc-500">{formatSavedAt(request.created_at)}</p>
        </div>
        <Badge tone="amber">offen</Badge>
      </div>
      {targetPlayer ? (
        <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
            {direction === "incoming" ? "Angefragter Spieler" : "Zielspieler"}
          </p>
          <PlayerCard
            disabled={targetPlayer.injured}
            player={mapOwnedPlayerToCardData(targetPlayer)}
            showArchetypes={archetypesEnabled}
            variant="draft"
          />
          <p className="mt-2 text-xs text-zinc-400">{formatTransferPlayerMeta(targetPlayer)}</p>
          <p className="mt-2 text-sm font-semibold text-lime-300">Gebot: {formatMoney(request.cash_amount)}</p>
        </div>
      ) : (
        <div className="mt-3">
          <p className="font-semibold text-zinc-100">{targetName}</p>
          <p className="mt-1 text-sm text-zinc-500">Gebot: {formatMoney(request.cash_amount)}</p>
        </div>
      )}
      {direction === "incoming" ? (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-amber-300">
            Bei Ablehnung sitzt der Spieler die kommende Saison gesperrt auf der Bank.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={acceptPoachRequestAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="request_id" type="hidden" value={request.id} />
              <Button size="sm" type="submit" variant="primary">
                Annehmen
              </Button>
            </form>
            <form action={declinePoachRequestAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="request_id" type="hidden" value={request.id} />
              <Button size="sm" type="submit" variant="outline">
                Ablehnen
              </Button>
            </form>
          </div>
        </div>
      ) : (
        <form action={cancelPoachRequestAction} className="mt-3">
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <input name="request_id" type="hidden" value={request.id} />
          <Button size="sm" type="submit" variant="outline">
            Zurückziehen
          </Button>
        </form>
      )}
    </div>
  );
}

export function TransferOfferCard({
  direction,
  offer,
  snapshot,
}: {
  direction: "incoming" | "outgoing";
  offer: TransferOfferSnapshot;
  snapshot: LobbySnapshot;
}) {
  const [counterOffer, setCounterOffer] = useState(false);
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;
  const targetPlayer = offer.target_club_player;
  const offeredPlayer = offer.offered_club_player;
  const targetName = targetPlayer ? getClubPlayerDisplayName(targetPlayer) : "Spieler";
  const counterparty = direction === "incoming" ? offer.from_club.club_name : offer.to_club.club_name;
  const canCounterOffer = direction === "incoming" && !offer.parent_offer_id && (offer.responder_club_id ?? offer.to_club_id) === offer.to_club_id;
  const counterOfferPlayers = getCounterOfferSwapPlayers(snapshot, offer);

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-zinc-50">{counterparty}</p>
          <p className="mt-1 text-xs text-zinc-500">{formatSavedAt(offer.created_at)}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {offer.parent_offer_id ? <Badge tone="blue">Gegenangebot</Badge> : null}
          <Badge tone="amber">offen</Badge>
        </div>
      </div>
      {offeredPlayer && targetPlayer ? (
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
          <div className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              {direction === "incoming" ? "Dein Spieler" : "Angefragt"}
            </p>
            <PlayerCard
              disabled={targetPlayer.injured}
              player={mapOwnedPlayerToCardData(targetPlayer)}
              showArchetypes={archetypesEnabled}
              variant="draft"
            />
            <p className="mt-2 text-xs text-zinc-400">{formatTransferPlayerMeta(targetPlayer)}</p>
          </div>
          <div className="flex flex-col items-center justify-center gap-1 px-1 text-zinc-500">
            <ArrowLeftRight size={16} aria-hidden />
            {offer.cash_amount > 0 ? (
              <p className="text-center text-xs font-semibold text-lime-300">+ {formatMoney(offer.cash_amount)}</p>
            ) : null}
          </div>
          <div className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              {direction === "incoming" ? "Im Tausch angeboten" : "Dein Spieler im Tausch"}
            </p>
            <PlayerCard
              disabled={offeredPlayer.injured}
              player={mapOwnedPlayerToCardData(offeredPlayer)}
              showArchetypes={archetypesEnabled}
              variant="draft"
            />
            <p className="mt-2 text-xs text-zinc-400">{formatTransferPlayerMeta(offeredPlayer)}</p>
            {offeredPlayer.injured ? (
              <Badge className="mt-2 w-fit" tone="red">
                verletzt
              </Badge>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-3 grid items-center gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
          {targetPlayer ? (
            <PlayerCard disabled={targetPlayer.injured} player={mapOwnedPlayerToCardData(targetPlayer)} showArchetypes={archetypesEnabled} variant="draft" />
          ) : null}
          <div>
            <p className="text-sm text-[var(--sc-muted)]">{direction === "incoming" ? `${counterparty} bietet für ${targetName}` : `Du bietest für ${targetName}`}</p>
            <p className="sc-num mt-1 text-3xl font-black text-[var(--sc-lime)]">{formatMoney(offer.cash_amount)}</p>
            <p className="mt-2 text-xs text-[var(--sc-muted)]">{formatTransferPlayerMeta(targetPlayer)}</p>
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {direction === "incoming" ? (
          <>
            <form action={acceptTransferOfferAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="offer_id" type="hidden" value={offer.id} />
              <Button size="sm" type="submit" variant="primary">
                <UserCheck size={14} aria-hidden />
                Annehmen
              </Button>
            </form>
            <form action={declineTransferOfferAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <input name="offer_id" type="hidden" value={offer.id} />
              <Button size="sm" type="submit" variant="outline">
                <X size={14} aria-hidden />
                Ablehnen
              </Button>
            </form>
            {canCounterOffer && targetPlayer ? (
              <Button onClick={() => setCounterOffer(true)} size="sm" type="button" variant="secondary">
                <ArrowLeftRight size={14} aria-hidden />
                Gegenangebot
              </Button>
            ) : null}
          </>
        ) : (
          <form action={cancelTransferOfferAction}>
            <input name="game_id" type="hidden" value={snapshot.game.id} />
            <input name="room_code" type="hidden" value={snapshot.game.room_code} />
            <input name="offer_id" type="hidden" value={offer.id} />
            <Button size="sm" type="submit" variant="outline">
              <X size={14} aria-hidden />
              Zurückziehen
            </Button>
          </form>
        )}
      </div>
      {counterOffer && targetPlayer ? (
        <CounterTransferOfferModal
          offer={offer}
          offerPlayers={counterOfferPlayers}
          onClose={() => setCounterOffer(false)}
          snapshot={snapshot}
          target={targetPlayer}
        />
      ) : null}
    </div>
  );
}

export function getCounterOfferSwapPlayers(snapshot: LobbySnapshot, offer: TransferOfferSnapshot) {
  const clubSquad = snapshot.club_squads?.find((clubSquad) => clubSquad.club.id === offer.from_club_id)?.squad;
  const transferMarketSquad = snapshot.transfer_market?.other_clubs.find((club) => club.club.id === offer.from_club_id)?.squad;
  const squad = clubSquad ?? transferMarketSquad ?? [];
  const reservedOfferPlayerIds = new Set(
    [
      ...(snapshot.transfer_market?.incoming_offers ?? []),
      ...(snapshot.transfer_market?.outgoing_offers ?? []),
    ].flatMap((openOffer) => openOffer.id !== offer.id && openOffer.offered_club_player_id ? [openOffer.offered_club_player_id] : []),
  );

  return squad.filter((player) => !reservedOfferPlayerIds.has(player.id));
}

export function CounterTransferOfferModal({
  offer,
  offerPlayers,
  onClose,
  snapshot,
  target,
}: {
  offer: TransferOfferSnapshot;
  offerPlayers: ClubPlayerSnapshot[];
  onClose: () => void;
  snapshot: LobbySnapshot;
  target: ClubPlayerSnapshot;
}) {
  const initialOfferedPlayerId =
    offer.offered_club_player_id && offerPlayers.some((clubPlayer) => clubPlayer.id === offer.offered_club_player_id)
      ? offer.offered_club_player_id
      : "none";
  const [offeredPlayerId, setOfferedPlayerId] = useState(initialOfferedPlayerId);
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;
  const defaultCashMillions = Math.max(0, Math.round(Number(offer.cash_amount) / 1_000_000));
  const selectedOfferPlayer =
    offeredPlayerId === "none" ? null : (offerPlayers.find((clubPlayer) => clubPlayer.id === offeredPlayerId) ?? null);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-4 py-6">
      <div className="max-h-[calc(100dvh-3rem)] w-full max-w-3xl overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 p-4 shadow-2xl shadow-black">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-zinc-50">Gegenangebot senden</p>
            <p className="mt-1 text-sm text-zinc-400">
              Der angefragte Spieler bleibt fix. Du veränderst nur Geldbetrag und optionalen Tauschspieler.
            </p>
          </div>
          <Button className="h-8 px-2" onClick={onClose} type="button" variant="outline">
            <X size={15} aria-hidden />
          </Button>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-start">
          <div className="rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Dein Spieler</p>
            <PlayerCard
              disabled={target.injured}
              player={mapOwnedPlayerToCardData(target)}
              showArchetypes={archetypesEnabled}
              variant="draft"
            />
            <p className="mt-2 text-xs text-zinc-400">{formatTransferPlayerMeta(target)}</p>
          </div>
          <div className="flex flex-col items-center justify-center gap-1 px-1 pt-8 text-zinc-500">
            <ArrowLeftRight size={18} aria-hidden />
          </div>
          <div className="rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              Spieler von {offer.from_club.club_name}
            </p>
            {selectedOfferPlayer ? (
              <>
                <PlayerCard
                  disabled={selectedOfferPlayer.injured}
                  player={mapOwnedPlayerToCardData(selectedOfferPlayer)}
                  showArchetypes={archetypesEnabled}
                  variant="draft"
                />
                <p className="mt-2 text-xs text-zinc-400">{formatTransferPlayerMeta(selectedOfferPlayer)}</p>
              </>
            ) : (
              <div className="flex min-h-[220px] items-center justify-center rounded-md border border-dashed border-zinc-700 bg-zinc-950/60 px-4 text-center text-xs text-zinc-500">
                Optional unten einen Spieler des Bieters auswählen
              </div>
            )}
          </div>
        </div>

        <form action={counterTransferOfferAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <input name="offer_id" type="hidden" value={offer.id} />
          <label className="grid gap-1 text-xs text-zinc-400">
            Geldbetrag in Mio
            <input
              className="h-10 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-lime-300"
              defaultValue={defaultCashMillions}
              min={0}
              name="cash_amount_millions"
              step={1}
              type="number"
            />
          </label>
          <label className="grid gap-1 text-xs text-zinc-400">
            Tauschspieler vom Bieter optional
            <select
              className="h-10 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-lime-300"
              name="offered_club_player_id"
              onChange={(event) => setOfferedPlayerId(event.target.value)}
              value={offeredPlayerId}
            >
              <option value="none">Kein Spieler</option>
              {offerPlayers.map((clubPlayer) => (
                <option key={clubPlayer.id} value={clubPlayer.id}>
                  {getClubPlayerDisplayName(clubPlayer)} ({formatTransferPlayerMeta(clubPlayer)})
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap justify-end gap-2 pt-1 sm:col-span-2">
            <Button onClick={onClose} type="button" variant="outline">
              Abbrechen
            </Button>
            <Button type="submit" variant="primary">
              <ArrowLeftRight size={14} aria-hidden />
              Gegenangebot senden
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
