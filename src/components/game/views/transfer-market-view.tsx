"use client";

import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Banknote,
  CalendarDays,
  Gavel,
  ShoppingCart,
  Target,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  sellClubPlayerAction,
} from "@/app/games/actions/scouting";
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
  formatStars,
  getScoutingCheckLabel,
} from "@/components/game/lib/dashboard-helpers";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric, SmallInfo } from "@/components/game/shared/metric";
import { SquadPositionBreakdown } from "@/components/game/shared/squad-breakdown";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { isQualifiedTransferProfit } from "@/lib/lobby/prestige";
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

import { formatTransferPlayerMeta, getPlayerPositionLabel } from "@/components/game/dashboard-shared";
import { getPhaseLabel } from "@/lib/lobby/phases";
import { cn } from "@/lib/utils";

const ZONE_LABEL: Record<string, string> = { GK: "Tor", DEF: "Abwehr", MID: "Mittelfeld", ATT: "Angriff" };

export function TransferMarketView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const searchParams = useSearchParams();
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
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Transfermarkt</PanelTitle>
            <PanelDescription>Verkaufe Spieler an den Pool und verwalte offene Manager-Angebote.</PanelDescription>
          </div>
          <ShoppingCart size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
          <Metric detail="aktueller Kontostand" icon={Banknote} label="Budget" value={formatMoney(overview.finance.money)} />
          <Metric detail="Verkäufe an den Pool" icon={UserMinus} label="Verkäufe" value={`${salesCount} von 2`} />
          <Metric detail="an andere Manager" icon={ArrowLeftRight} label="Abgänge" value={`${managerDeparturesCount} von ${MANAGER_TRANSFER_DEPARTURE_LIMIT}`} />
          <Metric
            detail={transfersBlocked ? "durch Game-Changer gesperrt" : isOffseason ? "Transfers möglich" : "Transfers nur in der Saisonpause"}
            icon={CalendarDays}
            label="Phase"
            value={getPhaseLabel(snapshot.game.phase)}
          />
        </div>
        <nav aria-label="Bereiche im Transfermarkt" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {[
            { href: "#pool", label: "Verkaufen" },
            { href: "#incoming", label: `Angebote${(transferMarket?.incoming_offers.length ?? 0) > 0 ? ` (${transferMarket!.incoming_offers.length})` : ""}` },
            { href: "#outgoing", label: `Deine Anfragen${(transferMarket?.outgoing_offers.length ?? 0) > 0 ? ` (${transferMarket!.outgoing_offers.length})` : ""}` },
            { href: "#poaching", label: "Abwerben" },
          ].map((item) => (
            <a
              className="inline-flex h-11 shrink-0 items-center rounded-lg border border-[var(--sc-line-strong)] px-3 text-sm font-semibold text-zinc-100 hover:bg-white/5"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </Panel>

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

      <Panel id="pool">
        <PanelHeader>
          <div>
            <PanelTitle>Eigener Kader</PanelTitle>
            <PanelDescription>
              {squadOverCapacity
                ? `${squadSize} / ${MAX_SQUAD_SIZE} Spieler · ${squadSize - MAX_SQUAD_SIZE} Entlassung(en) nötig`
                : `${squadSize} / ${MAX_SQUAD_SIZE} Spieler · ${MAX_SQUAD_SIZE - squadSize} Plätze frei`}
            </PanelDescription>
          </div>
          <Users size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge tone={isReleaseMode ? "amber" : saleCheck.ok ? "green" : "red"}>
            {isReleaseMode ? "Entlassungen nötig" : saleCheck.ok ? "Verkauf möglich" : getScoutingCheckLabel(saleCheck)}
          </Badge>
          <Badge tone={squadOverCapacity ? "red" : squadSize >= MAX_SQUAD_SIZE ? "amber" : "neutral"}>
            {squadSize} / {MAX_SQUAD_SIZE} Spieler
          </Badge>
        </div>
        {overview.squad.length > 0 ? <div className="mb-4"><SquadPositionBreakdown squad={overview.squad} /></div> : null}
        {overview.squad.length > 1 ? (
          <div className="mb-4">
            <p className="mb-2 text-xs font-medium text-[var(--sc-muted)]" id="pool-sort-label">Sortieren nach</p>
            <div aria-labelledby="pool-sort-label" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group">
              {SQUAD_SORT_OPTIONS.map((option) => {
                const active = sort.key === option.key;
                const Arrow = sort.ascending ? ArrowUp : ArrowDown;
                return (
                  <button
                    aria-label={active && option.key !== "position" ? `${option.label}, ${sort.ascending ? "niedrigste" : "höchste"} zuerst` : undefined}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition",
                      active ? "border-zinc-100 bg-zinc-100 text-zinc-950" : "border-[var(--sc-line-strong)] text-zinc-200 hover:bg-white/5",
                    )}
                    key={option.key}
                    onClick={() => setSort({ key: option.key, ascending: active && option.key !== "position" && !sort.ascending })}
                    type="button"
                  >
                    {option.label}
                    {active && option.key !== "position" ? <Arrow size={14} aria-hidden /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
        {overview.squad.length === 0 ? (
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">Keine Spieler im Kader.</div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {sortSquad(overview.squad, getSortValues, sort.key, sort.ascending).map((owned) => {
              const card = mapOwnedPlayerToCardData(owned);
              const positionLabel = getPlayerPositionLabel(owned.player);
              const currentStars = Number(owned.current_stars);
              const maxStars = Number(owned.player.skill_max ?? card.skill.max);
              const salePayout = squadOverCapacity ? 0 : getCardScoutingMoney(card.market);
              const purchasePrice = owned.purchase_price ?? null;
              const poolProfit = purchasePrice != null ? salePayout - purchasePrice : null;
              const isUnavailable = isPlayerUnavailableForSeason(seasonNumber, owned.unavailable_until_season);
              const contractPending = pendingContractIds.has(owned.id);
              const poolProfitLabel =
                poolProfit == null ? "—" : `${poolProfit > 0 ? "+" : ""}${formatMoney(poolProfit)}`;
              const poolProfitClassName =
                poolProfit == null
                  ? "text-zinc-500"
                  : isQualifiedTransferProfit(salePayout, purchasePrice)
                    ? "text-lime-300"
                    : poolProfit > 0
                      ? "text-emerald-300"
                      : poolProfit < 0
                        ? "text-red-400"
                        : "text-zinc-500";

              return (
                <div className="grid gap-3 rounded-lg border border-zinc-800 bg-zinc-900/55 p-3 sm:grid-cols-[132px_minmax(0,1fr)]" key={owned.id}>
                  <div className="hidden sm:block">
                    <PlayerCard disabled={owned.injured || isUnavailable} player={card} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
                  </div>
                  <div className="flex min-w-0 flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-base font-semibold text-zinc-50">{getClubPlayerDisplayName(owned)}</p>
                          <p className="mt-1 text-sm text-zinc-400">{positionLabel}</p>
                        </div>
                        <Badge tone={isUnavailable ? "amber" : owned.injured ? "red" : "green"}>
                          {isUnavailable ? "gesperrt (Saison)" : owned.injured ? "verletzt" : "fit"}
                        </Badge>
                      </div>
                      <dl className="sc-num mt-2 divide-y divide-white/5 text-sm">
                        {[
                          ["Stärke", `${formatStars(currentStars)} von max. ${formatStars(maxStars)} Sternen`, ""],
                          ["Einsatz", owned.current_zone === "bench" ? "Bank" : (ZONE_LABEL[owned.current_zone] ?? owned.current_zone), ""],
                          ["Kaufpreis", purchasePrice != null ? formatMoney(purchasePrice) : "—", ""],
                          ["Transferwert", formatMoney(getCardTransferMoney(card.market)), ""],
                          [squadOverCapacity ? "Erlös bei Entlassung" : "Erlös beim Verkauf", formatMoney(salePayout), "font-semibold text-zinc-50"],
                          ["Gewinn ggü. Kaufpreis", poolProfitLabel, poolProfitClassName],
                        ].map(([label, value, valueClass]) => (
                          <div className="flex items-baseline justify-between gap-3 py-1" key={label}>
                            <dt className="text-xs text-zinc-400">{label}</dt>
                            <dd className={cn("text-right text-zinc-200", valueClass)}>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    {contractPending ? (
                      <div className="space-y-2">
                        <p className="text-sm text-[var(--sc-amber)]">Vertrag ausgelaufen: kein Verkauf möglich. Entscheide erst, ob du verlängerst oder ihn ziehen lässt.</p>
                        <Link
                          className="inline-flex min-h-11 items-center rounded-lg border border-[var(--sc-line-strong)] px-3 text-sm font-semibold text-zinc-100 hover:bg-white/5"
                          href={`/games/${snapshot.game.room_code}?view=office#contracts`}
                        >
                          Zum Vertrag
                        </Link>
                      </div>
                    ) : (
                    <form action={sellClubPlayerAction}>
                      <input name="game_id" type="hidden" value={snapshot.game.id} />
                      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                      <input name="club_player_id" type="hidden" value={owned.id} />
                      <input name="return_view" type="hidden" value="transfer" />
                      <Button disabled={!saleCheck.ok} size="sm" type="submit" variant={isReleaseMode ? "secondary" : "outline"}>
                        <UserMinus size={14} aria-hidden />
                        {isReleaseMode ? `Entlassen · ${formatMoney(salePayout)}` : `Für ${formatMoney(salePayout)} verkaufen`}
                      </Button>
                    </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel className="bg-zinc-950/75" id="incoming">
          <PanelHeader>
            <div>
              <PanelTitle>Eingehende Angebote</PanelTitle>
              <PanelDescription>Akzeptiere oder lehne offene Anfragen anderer Manager ab.</PanelDescription>
            </div>
            <Gavel size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {!transferMarket || transferMarket.incoming_offers.length === 0 ? (
            <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-sm text-zinc-500">
              Keine eingehenden Angebote.
            </div>
          ) : (
            <div className="space-y-3">
              {transferMarket.incoming_offers.map((offer) => (
                <TransferOfferCard direction="incoming" key={offer.id} offer={offer} snapshot={snapshot} />
              ))}
            </div>
          )}
        </Panel>
        <Panel className="bg-zinc-950/75" id="outgoing">
          <PanelHeader>
            <div>
              <PanelTitle>Ausgehende Anfragen</PanelTitle>
              <PanelDescription>Offene Angebote, die du zurückziehen kannst.</PanelDescription>
            </div>
            <ShoppingCart size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {!transferMarket || transferMarket.outgoing_offers.length === 0 ? (
            <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-sm text-zinc-500">
              Keine ausgehenden Angebote.
            </div>
          ) : (
            <div className="space-y-3">
              {transferMarket.outgoing_offers.map((offer) => (
                <TransferOfferCard direction="outgoing" key={offer.id} offer={offer} snapshot={snapshot} />
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="scroll-mt-24" id="poaching" />
      {transferMarket?.poach_setup_error ? (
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
          <Panel className="bg-zinc-950/75" id="poaching-panel">
            <PanelHeader>
              <div>
                <PanelTitle>Abwerbung unzufriedener Spieler</PanelTitle>
                <PanelDescription>
                  Nur in der Saisonpause. Dein Vereinsstatus ({ownPoachAttractiveness} Sterne) erlaubt Abwerbungen von Spielern, die beim Gegner über seinem Status liegen. Pro Saison nur ein Angebot pro anderem Verein.
                </PanelDescription>
              </div>
              <Target size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            {!poachingEnabled ? (
              <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-sm text-zinc-500">
                Abwerbungen sind aktuell nicht möglich.
              </div>
            ) : !transferMarket || transferMarket.poachable_clubs.length === 0 ? (
              <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-sm text-zinc-500">
                Aktuell keine abwerbbaren Spieler bei anderen Managern.
              </div>
            ) : (
              <div className="space-y-4">
                {transferMarket.poachable_clubs.map((entry) => (
                  <div
                    className="overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/55"
                    key={entry.club.id}
                  >
                    <div
                      className="h-1"
                      style={{ backgroundColor: entry.club.club_color ?? "#3f3f46" }}
                    />
                    <div className="p-3">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-zinc-100">{entry.club.club_name}</p>
                          <p className="text-xs text-zinc-500">
                            {entry.club.manager_name} · Status {entry.attractiveness_stars} Sterne
                          </p>
                        </div>
                        <Badge tone="neutral">Gegner</Badge>
                      </div>
                      <div className="grid gap-3 lg:grid-cols-2">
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

          <div className="grid gap-4 xl:grid-cols-2">
            <Panel className="bg-zinc-950/75" id="poach-incoming">
              <PanelHeader>
                <div>
                  <PanelTitle>Eingehende Abwerbungen</PanelTitle>
                  <PanelDescription>Ablehnung sperrt den Spieler für die kommende Saison auf der Bank.</PanelDescription>
                </div>
                <Gavel size={18} className="text-[var(--club-text)]" aria-hidden />
              </PanelHeader>
              {!transferMarket || transferMarket.incoming_poach_requests.length === 0 ? (
                <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-sm text-zinc-500">
                  Keine eingehenden Abwerbungen.
                </div>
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
            <Panel className="bg-zinc-950/75" id="poach-outgoing">
              <PanelHeader>
                <div>
                  <PanelTitle>Ausgehende Abwerbungen</PanelTitle>
                  <PanelDescription>Offene Anfragen an schwächer eingestufte Vereine. Pro Saison nur ein Zielspieler pro Gegner-Verein.</PanelDescription>
                </div>
                <Target size={18} className="text-[var(--club-text)]" aria-hidden />
              </PanelHeader>
              {!transferMarket || transferMarket.outgoing_poach_requests.length === 0 ? (
                <div className="rounded-md border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-sm text-zinc-500">
                  Keine ausgehenden Abwerbungen.
                </div>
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
        <div className="mt-3 grid gap-2 text-xs text-zinc-400 sm:grid-cols-2">
          <SmallInfo label="Angefragt" value={targetName} />
          <SmallInfo label="Position / Stärke" value={formatTransferPlayerMeta(targetPlayer)} />
          <SmallInfo label="Geld" value={formatMoney(offer.cash_amount)} />
          <SmallInfo label="Von" value={offer.from_club.club_name} />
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
