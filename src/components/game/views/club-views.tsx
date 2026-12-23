"use client";

import {
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Crown,
  Dumbbell,
  Eye,
  GraduationCap,
  Hammer,
  HeartPulse,
  Home,
  LineChart,
  Pencil,
  Sparkles,
  UserCheck,
  UserMinus,
  Users,
  X,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  healPlayerMedicalAction,
  renameClubPlayerAction,
  respecPlayerArchetypeAction,
  upgradeInvestmentAction,
} from "@/app/games/actions/offseason";
import {
  dismissStaffAction,
  recruitStaffOpenAction,
  recruitStaffResolveAction,
} from "@/app/games/actions/staff";
import {
  createTransferOfferAction,
} from "@/app/games/actions/transfers";
import { healInjuredPlayerAction } from "@/app/games/actions/game-changers";
import {
  formatMoney,
  formatStars,
  getClubStatusLabel,
  getInvestmentLabel,
} from "@/components/game/lib/dashboard-helpers";
import {
  canUpgradeEndgameFacility,
  ENDGAME_FACILITY_LABELS,
  getEndgameFacilityLevel,
  getEndgameUpgradeCost,
  getEndgameUpgradeReasonLabel,
  getEndgameUnlockRequirement,
  getInvestmentActionLimit,
  isEndgameUnlockMet,
  resolveClubInvestmentStatus,
  type EndgameFacilityAction,
} from "@/lib/lobby/endgame-facilities";
import { ArchetypeMatchupGuide } from "@/components/game/shared/archetype-matchup-guide";
import { AccountStatementPanel } from "@/components/game/account-statement-panel";
import { BuildingArt, CardArt, StadiumArt, StaffArt } from "@/components/game/art/game-art";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { SquadArchetypeOverview } from "@/components/game/shared/squad-archetype-overview";
import { Metric, SmallInfo } from "@/components/game/shared/metric";
import { SquadPositionBreakdown } from "@/components/game/shared/squad-breakdown";
import { SponsorPanel } from "@/components/game/sponsor-panel";
import { DrawnGameChangersList, PendingEffectsList } from "@/components/game/pending-effects-list";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { ARCHETYPE_META } from "@/lib/lobby/archetypes";
import { canUpgradeFacility, getStaffRecruitBlockReason, getStaffRecruitHint, getStaffRecruitReasonLabel, getUpgradeCost, getUpgradeReasonLabel, type UpgradeAction } from "@/lib/lobby/investments";
import { isOffseasonPendingScopeActive } from "@/lib/lobby/offseason-pending-effects";
import { isInvestmentPhase, isSeasonPhase } from "@/lib/lobby/phases";
import { isClubStatusOverrideActive, resolveEffectiveClubStatus } from "@/lib/lobby/club-status";
import { getScoutingCapacity, getStadiumIncome, getTrainingCapacity, MAX_SQUAD_SIZE } from "@/lib/game/rules";
import {
  isOffseasonTransfersBlocked,
  isOffseasonPhase,
} from "@/lib/lobby/scouting";
import {
  getCardTransferMoney,
  getOwnedCardTransferMillions,
  mapOwnedPlayerToCardData,
} from "@/lib/lobby/player-card-mapper";
import {
  CLUB_PLAYER_CUSTOM_NAME_MAX_LENGTH,
  getClubPlayerDisplayName,
} from "@/lib/lobby/player-names";
import { isPlayerUnavailableForSeason } from "@/lib/lobby/poach";
import type {
  ClubPlayerSnapshot,
  LobbyClub,
  LobbySnapshot,
  StaffOfferSnapshot,
} from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

import { describeStaffEffects, formatEffects, formatTransferPlayerMeta, getPositionRank } from "@/components/game/dashboard-shared";

export function ClubOverviewView({
  focus,
  ownClub,
  snapshot,
}: {
  focus: "grounds" | "squad";
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
}) {
  const overview = snapshot.club_overview;

  if (!ownClub || !overview) {
    return (
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>{focus === "squad" ? "Kaderübersicht" : "Vereinsgelände"}</PanelTitle>
            <PanelDescription>Clubdaten werden geladen.</PanelDescription>
          </div>
          <Building2 size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  const groundsHiddenSections = [
    ...(snapshot.game.settings.sponsoring_enabled === false ? ["sponsoring"] : []),
    ...(!overview.open_staff_offer ? ["staff"] : []),
  ];

  return (
    <div className="space-y-4">
      {focus === "grounds" ? (
        <div className="relative overflow-hidden rounded-2xl border border-[var(--sc-line)]">
          <StadiumArt className="h-36 w-full sm:h-52" level={ownClub.stadium_level ?? 1} />
          <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8 font-bold">Stadion, Stufe {ownClub.stadium_level ?? 1} von 4</p>
        </div>
      ) : null}
      {focus === "grounds" ? <ClubFinancePanel ownClub={ownClub} overview={overview} snapshot={snapshot} /> : null}
      {focus === "grounds" ? <AccountStatementPanel entries={snapshot.statement ?? []} /> : null}
      {focus === "grounds" ? <FacilityUpgradePanel ownClub={ownClub} overview={overview} snapshot={snapshot} /> : null}
      {focus === "grounds" ? (
        snapshot.game.settings.sponsoring_enabled === false ? (
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Sponsoring</PanelTitle>
                <PanelDescription>Sponsoring ist in den Lobby-Einstellungen für diesen Spielstand ausgeschaltet.</PanelDescription>
              </div>
              <Banknote size={18} className="text-zinc-500" aria-hidden />
            </PanelHeader>
          </Panel>
        ) : (
          <SponsorPanel ownClub={ownClub} overview={overview} snapshot={snapshot} />
        )
      ) : null}
      {focus === "grounds" && overview.open_staff_offer ? (
        <StaffMarketView offer={overview.open_staff_offer} ownClub={ownClub} snapshot={snapshot} />
      ) : null}
      {focus === "squad" ? <SquadHubPanel ownClub={ownClub} overview={overview} snapshot={snapshot} /> : null}
      {focus === "grounds" ? <ClubCardsPanel ownClub={ownClub} overview={overview} snapshot={snapshot} /> : null}
      <ViewGuidePanel
        hiddenSectionIds={focus === "grounds" ? groundsHiddenSections : undefined}
        roomCode={snapshot.game.room_code}
        view={focus === "squad" ? "squad" : "grounds"}
      />
    </div>
  );
}

export function ClubFinancePanel({
  ownClub,
  overview,
  snapshot,
}: {
  ownClub: LobbyClub;
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  snapshot: LobbySnapshot;
}) {
  const finance = overview.finance;
  const season = snapshot.season;
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const effectiveStatus = resolveEffectiveClubStatus(ownClub, seasonNumber);
  const statusOverrideActive = finance.status_override_active ?? isClubStatusOverrideActive(ownClub, seasonNumber);

  const managerStanding = season?.manager_standings.find((s) => s.club_id === ownClub.id);
  const hasActiveSeason = Boolean(season && !season.setup_error);
  const managerRank = managerStanding?.rank ?? finance.placement_rank ?? ownClub.season_rank ?? 1;
  const placementReward = finance.placement_reward;
  const stadiumIncome = finance.stadium_income;
  const totalIncome = finance.projected_income;
  const wages = finance.wages;
  const net = finance.projected_net;
  const staffBonus = finance.staff_income_bonus ?? 0;
  const wageMultiplier = finance.wage_multiplier ?? 1;
  const wagePerStar = wageMultiplier === 1 ? "1 Mio. €" : `${String(Math.round(wageMultiplier * 100) / 100).replace(".", ",")} Mio. €`;

  const seasonRunning = isSeasonPhase(snapshot.game.phase);
  const currentMatchday = season?.current_matchday ?? snapshot.own_fixture?.current_matchday;
  const rankLabel =
    hasActiveSeason || seasonRunning
      ? `Platz ${managerRank} der Manager, Stand Spieltag ${currentMatchday ?? "–"}`
      : `Platz ${managerRank} der Manager, letztes Saisonende`;

  return (
    <Panel id="finance">
      <PanelHeader>
        <div>
          <PanelTitle>{ownClub.club_name}</PanelTitle>
          <PanelDescription>Finanzen und voraussichtliche Saisonabrechnung.</PanelDescription>
        </div>
        <Banknote size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Metric detail="aktueller Kontostand" icon={Banknote} label="Geld" value={formatMoney(finance.money)} />
        <Metric detail={`${formatStars(finance.squad_stars)} Kadersterne × ${wagePerStar}`} icon={Users} label="Gehälter" value={formatMoney(wages)} />
      </div>

      <div className="rounded-md border border-zinc-800 bg-zinc-900/70 overflow-hidden">
        <div className="border-b border-zinc-800 px-4 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Einnahmen</p>
        </div>
        <div className="divide-y divide-zinc-800/60">
          <div className="flex items-center justify-between px-4 py-2.5">
            <div>
              <p className="text-sm text-zinc-200">Stadioneinnahmen</p>
              <p className="text-xs text-zinc-500">
                Stadion L{ownClub.stadium_level ?? 1} · Status: {getClubStatusLabel(effectiveStatus)}
                {statusOverrideActive ? " · Game Changer aktiv" : ""}
              </p>
            </div>
            <p className="text-sm font-semibold text-emerald-300">+{formatMoney(stadiumIncome)}</p>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <div>
              <p className="text-sm text-zinc-200">Platzierungsprämie</p>
              <p className="text-xs text-zinc-500">{rankLabel}</p>
            </div>
            <p className="text-sm font-semibold text-emerald-300">+{formatMoney(placementReward)}</p>
          </div>
          {staffBonus !== 0 ? (
            <div className="flex items-center justify-between px-4 py-2.5">
              <p className="text-sm text-zinc-200">Bonus durch dein Personal</p>
              <p className="text-sm font-semibold text-emerald-300">+{formatMoney(staffBonus)}</p>
            </div>
          ) : null}
          <div className="flex items-center justify-between bg-zinc-800/30 px-4 py-2.5">
            <p className="text-sm font-semibold text-zinc-300">Einnahmen gesamt</p>
            <p className="text-sm font-bold text-emerald-200">+{formatMoney(totalIncome)}</p>
          </div>
        </div>

        <div className="border-b border-t border-zinc-800 px-4 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Ausgaben</p>
        </div>
        <div className="divide-y divide-zinc-800/60">
          <div className="flex items-center justify-between px-4 py-2.5">
            <div>
              <p className="text-sm text-zinc-200">Gehälter</p>
              <p className="text-xs text-zinc-500">{formatStars(finance.squad_stars)} Sterne × {wagePerStar}{wageMultiplier !== 1 ? " (Personal senkt die Gehälter)" : ""}</p>
            </div>
            <p className="text-sm font-semibold text-rose-300">−{formatMoney(wages)}</p>
          </div>
        </div>

        <div className="border-t border-zinc-800 bg-zinc-800/30 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-zinc-200">Netto bei Saisonabschluss</p>
              <p className="text-xs text-zinc-500">Abrechnung erfolgt am Saisonende. Rang und Status zum Zeitpunkt der Abrechnung maßgeblich.</p>
            </div>
            <p className={cn("ml-4 shrink-0 text-xl font-black", net >= 0 ? "text-emerald-200" : "text-rose-200")}>
              {net >= 0 ? "+" : ""}{formatMoney(net)}
            </p>
          </div>
        </div>
      </div>
    </Panel>
  );
}

export function FacilityUpgradePanel({
  ownClub,
  overview,
  snapshot,
}: {
  ownClub: LobbyClub;
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  snapshot: LobbySnapshot;
}) {
  const actionsThisSeason = overview.investments.map((investment) => investment.action);
  const investmentPhaseActive = isInvestmentPhase(snapshot.game.phase);

  const managerStanding = snapshot.season?.manager_standings.find((s) => s.club_id === ownClub.id);
  const seasonNumber = Number(snapshot.game.settings?.seasonNumber ?? 1);
  const clubStatus = resolveEffectiveClubStatus(ownClub, seasonNumber);
  const statusOverrideActive = isClubStatusOverrideActive(ownClub, seasonNumber);

  const extraInvestmentSlots = overview.staff.reduce((sum, s) => {
    return sum + (s.card.effects as Array<{ type: string; extra?: number }>)
      .filter((e) => e.type === "investment_action_bonus")
      .reduce((a, e) => a + (e.extra ?? 0), 0);
  }, 0);
  const actionLimit = getInvestmentActionLimit(extraInvestmentSlots, ownClub.construction_yard_built ?? false);
  const investmentClubStatus = resolveClubInvestmentStatus(
    ownClub,
    seasonNumber,
    managerStanding?.stage_score,
  );

  const LEVELS = [1, 2, 3, 4] as const;
  const ALL_STATUSES = ["newly_promoted", "established", "mid_table", "title_contender"] as const;
  const [stadiumViewStatus, setStadiumViewStatus] = useState<typeof ALL_STATUSES[number]>(clubStatus);

  function renderTrainingEffects(level: number) {
    const cur = getTrainingCapacity(level);
    const next = level < 4 ? getTrainingCapacity(level + 1) : null;
    return (
      <div className="mt-3 space-y-2 rounded-md border border-zinc-800 bg-zinc-950/50 p-3 text-xs">
        <div>
          <p className="font-semibold text-zinc-400">Aktuell (Stufe {level})</p>
          <p className="mt-1 text-zinc-300">
            {cur.players} Spieler/Phase · max +{cur.maxStarsPerPlayer} Stern(e)/Spieler
            {cur.guaranteedStarForPlayers > 0 ? " · +1 Stern garantiert" : ""}
          </p>
        </div>
        {next ? (
          <div className="border-t border-zinc-800 pt-2">
            <p className="font-semibold text-[var(--club-text)]">Stufe {level + 1}</p>
            <p className="mt-1 text-zinc-400">
              {next.players} Spieler/Phase · max +{next.maxStarsPerPlayer} Stern(e)/Spieler
              {next.guaranteedStarForPlayers > 0 ? " · +1 Stern garantiert" : ""}
            </p>
          </div>
        ) : (
          <div className="border-t border-zinc-800 pt-2">
            <p className="text-zinc-400">Höchste Stufe erreicht.</p>
          </div>
        )}
      </div>
    );
  }

  function renderScoutingEffects(level: number) {
    const cur = getScoutingCapacity(level);
    const next = level < 4 ? getScoutingCapacity(level + 1) : null;
    return (
      <div className="mt-3 space-y-2 rounded-md border border-zinc-800 bg-zinc-950/50 p-3 text-xs">
        <div>
          <p className="font-semibold text-zinc-400">Aktuell (Stufe {level})</p>
          <p className="mt-1 text-zinc-300">{cur.players} Karte(n) pro Scouting-Phase</p>
        </div>
        {next ? (
          <div className="border-t border-zinc-800 pt-2">
            <p className="font-semibold text-[var(--club-text)]">Stufe {level + 1}</p>
            <p className="mt-1 text-zinc-400">{next.players} Karte(n) pro Scouting-Phase</p>
          </div>
        ) : (
          <div className="border-t border-zinc-800 pt-2">
            <p className="text-zinc-400">Höchste Stufe erreicht.</p>
          </div>
        )}
      </div>
    );
  }

  function renderStadiumEffects(currentLevel: number) {
    return (
      <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/50 p-3 text-xs">
        {statusOverrideActive ? (
          <p className="mb-2 text-[11px] text-emerald-300">
            Game-Changer-Status aktiv: {getClubStatusLabel(clubStatus)} (Stadioneinnahmen bis Saisonende)
          </p>
        ) : null}
        <div className="mb-2 flex flex-wrap gap-1">
          {ALL_STATUSES.map((st) => {
            const isOwn = st === clubStatus;
            const isSelected = st === stadiumViewStatus;
            return (
              <button
                key={st}
                onClick={() => setStadiumViewStatus(st)}
                type="button"
                className={cn(
                  "min-h-9 rounded-md px-2 text-xs font-semibold transition-colors",
                  isSelected
                    ? "bg-zinc-100 text-zinc-950"
                    : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200",
                  isOwn && !isSelected && "ring-1 ring-[var(--club-color)]/50",
                )}
              >
                {getClubStatusLabel(st)}{isOwn ? " ★" : ""}
              </button>
            );
          })}
        </div>
        <div className="sc-num grid grid-cols-2 gap-1.5 lg:grid-cols-1">
          {LEVELS.map((lvl) => {
            const income = getStadiumIncome(lvl, stadiumViewStatus);
            const isCurrent = lvl === currentLevel;
            return (
              <div
                key={lvl}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2",
                  isCurrent
                    ? "border-[var(--club-color)] bg-[var(--club-color)]/15"
                    : lvl < currentLevel
                      ? "border-zinc-800 bg-zinc-900/30"
                      : "border-zinc-700 bg-zinc-900/50",
                )}
              >
                <span className={cn("font-semibold", isCurrent ? "text-zinc-50" : lvl > currentLevel ? "text-zinc-300" : "text-zinc-400")}>
                  Stufe {lvl}
                  {isCurrent ? <span className="sr-only"> (aktuell)</span> : null}
                </span>
                <span className={cn("font-bold", isCurrent ? "text-[var(--club-text)]" : lvl > currentLevel ? "text-zinc-200" : "text-zinc-400")}>{formatMoney(income)}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const facilities: Array<{
    action: UpgradeAction;
    icon: typeof Home;
    label: string;
    level: number;
    renderEffects: (level: number) => ReactNode;
  }> = [
    { action: "training", icon: Dumbbell, label: "Training", level: ownClub.training_level ?? 1, renderEffects: renderTrainingEffects },
    { action: "scouting", icon: Eye, label: "Scouting", level: ownClub.scouting_level ?? 1, renderEffects: renderScoutingEffects },
    { action: "stadium", icon: Building2, label: "Stadion", level: ownClub.stadium_level ?? 1, renderEffects: renderStadiumEffects },
  ];

  return (
    <Panel id="facilities">
      <PanelHeader>
        <div>
          <PanelTitle>Vereinsgelände</PanelTitle>
          <PanelDescription>
            {overview.investments.length} von {actionLimit} Ausbau-Aktionen in Saison {overview.season_number} genutzt.
            {ownClub.construction_yard_built ? " · Bauhof: +2 Slots" : ""}
          </PanelDescription>
        </div>
        <Building2 size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-3 lg:grid-cols-3 xl:grid-cols-4">
        {facilities.map((facility) => {
          const check = canUpgradeFacility({
            action: facility.action,
            actionsThisSeason,
            currentLevel: facility.level,
            money: overview.finance.money,
            extraActionBonus: extraInvestmentSlots,
            actionLimit,
          });
          const stadiumBlocked = facility.action === "stadium" && overview.stadium_upgrade_blocked_by_sponsor;
          const upgradeDisabled = !investmentPhaseActive || !check.ok || stadiumBlocked;
          const cost = getUpgradeCost(facility.action, facility.level);
          const Icon = facility.icon;
          const disabledTitle = stadiumBlocked
            ? "Denkmalschutz-Sponsoring: Stadionausbau gesperrt"
            : !investmentPhaseActive
              ? "Ausbau ist nur in der Saisonpause möglich"
              : check.ok
                ? "Upgrade kaufen"
                : getUpgradeReasonLabel(check.reason);

          return (
            <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70 p-4" key={facility.action}>
              <BuildingArt action={facility.action} className="-mx-4 -mt-4 mb-4 aspect-video shrink-0" level={facility.level} />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-50">{facility.label}</p>
                  <p className="mt-0.5 text-xs font-bold text-[var(--club-text)]">Stufe {facility.level} von 4</p>
                </div>
                <Icon size={18} className="text-[var(--club-text)]" aria-hidden />
              </div>

              {facility.renderEffects(facility.level)}

              <div className="mt-auto flex pt-3 items-center justify-between text-sm text-zinc-400">
                <span>Nächste Stufe kostet</span>
                <span className="sc-num font-bold text-zinc-50">{facility.level >= 4 ? "Höchste Stufe erreicht" : formatMoney(cost)}</span>
              </div>
              <form action={upgradeInvestmentAction} className="mt-2">
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <input name="club_id" type="hidden" value={ownClub.id} />
                <input name="action" type="hidden" value={facility.action} />
                <Button
                  className="w-full"
                  disabled={upgradeDisabled}
                  title={disabledTitle}
                  type="submit"
                >
                  {stadiumBlocked
                    ? "Stadionausbau gesperrt"
                    : !investmentPhaseActive
                      ? "Nur in der Saisonpause"
                      : check.ok
                        ? `Ausbauen · ${formatMoney(cost)}`
                        : getUpgradeReasonLabel(check.reason)}
                </Button>
              </form>
            </div>
          );
        })}

        {(
          [
            { action: "medical" as EndgameFacilityAction, icon: HeartPulse, effects: ["1 manuelle Heilung/Saison", "2 manuelle Heilungen/Saison", "Alle Verletzungen sofort geheilt"] },
            { action: "analytics" as EndgameFacilityAction, icon: LineChart, effects: ["Letzte Gegner-Aufstellung", "Live-Einblick nach Bestätigung", "Deadline-Day Insider"] },
            { action: "youth_academy" as EndgameFacilityAction, icon: GraduationCap, effects: ["1 NLZ-Talent je Saisonpause", "Archetyp-Umschmiede 1x/Saison", "2 Talente + Trainingsgarantie"] },
            { action: "construction_yard" as EndgameFacilityAction, icon: Hammer, effects: ["+2 Investment-Aktionen dauerhaft"] },
          ] as const
        ).map((facility) => {
          const level = getEndgameFacilityLevel(ownClub, facility.action);
          const maxLevel = facility.action === "construction_yard" ? 1 : 3;
          const targetLevel = facility.action === "construction_yard" ? 1 : Math.min(maxLevel, level + 1);
          const requirement = getEndgameUnlockRequirement(facility.action, targetLevel);
          const unlockMet = isEndgameUnlockMet(investmentClubStatus, requirement);
          const check = canUpgradeEndgameFacility({
            action: facility.action,
            actionsThisSeason,
            clubStatus: investmentClubStatus,
            currentLevel: level,
            money: overview.finance.money,
            actionLimit,
          });
          const upgradeDisabled = !investmentPhaseActive || !check.ok;
          const cost = getEndgameUpgradeCost(facility.action, level);
          const Icon = facility.icon;
          const lockLabel =
            requirement === "title_contender" ? "Benötigt: Titelanwärter" : "Benötigt: Mittlerer Tabellenplatz";

          return (
            <div className="flex flex-col overflow-hidden rounded-xl border border-violet-900/50 bg-violet-950/20 p-4 lg:col-span-1" key={facility.action}>
              <BuildingArt action={facility.action} className="-mx-4 -mt-4 mb-4 aspect-video shrink-0" level={level} />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-50">{ENDGAME_FACILITY_LABELS[facility.action]}</p>
                  <p className="mt-0.5 text-xs font-bold text-violet-300">
                    {facility.action === "construction_yard"
                      ? level >= 1
                        ? "Gebaut"
                        : "Nicht gebaut"
                      : `Stufe ${level}/${maxLevel}`}
                  </p>
                </div>
                <Icon size={18} className="text-violet-300" aria-hidden />
              </div>
              {!unlockMet && level < maxLevel ? (
                <p className="mt-2 rounded border border-amber-900/60 bg-amber-950/30 px-2 py-1 text-[11px] text-amber-200">{lockLabel}</p>
              ) : null}
              <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/50 p-3 text-xs text-zinc-300">
                {facility.action === "construction_yard" ? (
                  <p>Einmaliger Kauf — dauerhaft +2 Bauprojekte pro Saisonpause.</p>
                ) : (
                  <ul className="space-y-1">
                    {facility.effects.map((effect, index) => (
                      <li className={cn(index + 1 === level ? "font-semibold text-violet-200" : index + 1 < level ? "text-zinc-400 line-through" : "")} key={effect}>
                        Stufe {index + 1}: {effect}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="mt-auto flex pt-3 items-center justify-between text-sm text-zinc-400">
                <span>{facility.action === "construction_yard" && level >= 1 ? "Status" : "Nächste Stufe kostet"}</span>
                <span className="sc-num font-bold text-zinc-50">
                  {level >= maxLevel ? "Max erreicht" : formatMoney(cost)}
                </span>
              </div>
              <form action={upgradeInvestmentAction} className="mt-2">
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <input name="club_id" type="hidden" value={ownClub.id} />
                <input name="action" type="hidden" value={facility.action} />
                <Button
                  className="w-full"
                  disabled={upgradeDisabled}
                  title={
                    !investmentPhaseActive
                      ? "Ausbau ist nur in der Saisonpause möglich"
                      : check.ok
                        ? "Upgrade kaufen"
                        : getEndgameUpgradeReasonLabel(check.reason)
                  }
                  type="submit"
                >
                  {!investmentPhaseActive
                    ? "Nur in der Saisonpause"
                    : check.ok
                      ? facility.action === "construction_yard" && level >= 1
                        ? "Bereits gebaut"
                        : `Ausbauen · ${formatMoney(cost)}`
                      : getEndgameUpgradeReasonLabel(check.reason)}
                </Button>
              </form>
            </div>
          );
        })}

        {/* Mitarbeiter-Karte */}
        {(() => {
          const hasFreeStaffOffer = overview.pending_effects.some(
            (effect) =>
              effect.effect_type === "free_staff_offer" &&
              isOffseasonPendingScopeActive(effect.scope, snapshot.game.phase),
          );
          const hasFreeStaffSigning = overview.pending_effects.some(
            (effect) =>
              effect.effect_type === "free_staff_signing" &&
              isOffseasonPendingScopeActive(effect.scope, snapshot.game.phase),
          );
          const staffRecruitInput = {
            actionsThisSeason,
            currentStaffCount: overview.staff.length,
            hasOpenOffer: Boolean(overview.open_staff_offer),
            extraActionBonus: extraInvestmentSlots,
            actionLimit,
            hasFreeStaffOffer,
          };
          const staffBlockReason = getStaffRecruitBlockReason(staffRecruitInput);
          const staffCheckOk = staffBlockReason === null;
          const staffHint = getStaffRecruitHint({
            hasFreeStaffOffer,
            hasFreeStaffSigning,
            actionsThisSeason,
            extraActionBonus: extraInvestmentSlots,
            actionLimit,
          });
          const staffDisabled = !investmentPhaseActive || !staffCheckOk;
          return (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-50">Mitarbeiter</p>
                  <p className="mt-0.5 text-xs font-bold text-[var(--club-text)]">{overview.staff.length}/3 angeheuert</p>
                </div>
                <UserCheck size={18} className="text-[var(--club-text)]" aria-hidden />
              </div>
              <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/50 p-3 text-xs">
                <p className="font-semibold text-zinc-400">Wie es funktioniert</p>
                <p className="mt-1 text-zinc-300">2 zufällige Mitarbeiterkarten werden gezogen. Einen kannst du rekrutieren oder beide ablehnen.</p>
                <p className="mt-1.5 text-zinc-500">Max. 3 Mitarbeiter. Entlassen jederzeit möglich.</p>
                {hasFreeStaffOffer ? (
                  <p className="mt-2 text-amber-200">
                    Manager of the Year: Zuerst Mitarbeiter ziehen, solange noch Investment-Aktionen frei sind – danach geht der Gratis-Zug nicht mehr.
                  </p>
                ) : null}
                {staffHint && !hasFreeStaffOffer ? <p className="mt-2 text-emerald-300">{staffHint}</p> : null}
              </div>
              <form action={recruitStaffOpenAction} className="mt-4">
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <input name="club_id" type="hidden" value={ownClub.id} />
                <Button
                  className="w-full"
                  disabled={staffDisabled}
                  title={
                    !investmentPhaseActive
                      ? "Ausbau ist nur in der Saisonpause möglich"
                      : staffCheckOk
                        ? hasFreeStaffOffer
                          ? "Gratis Staff-Draw (Game Changer)"
                          : "Mitarbeitermarkt öffnen"
                        : getStaffRecruitReasonLabel(staffBlockReason ?? "investment_action_limit")
                  }
                  type="submit"
                >
                  {!investmentPhaseActive
                    ? "Nur in der Saisonpause"
                    : staffCheckOk
                      ? hasFreeStaffOffer
                        ? "Gratis Mitarbeiter ziehen"
                        : "Mitarbeiter rekrutieren"
                      : getStaffRecruitReasonLabel(staffBlockReason ?? "investment_action_limit")}
                </Button>
              </form>
            </div>
          );
        })()}
      </div>
      {overview.investments.length > 0 ? (
        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {overview.investments.map((investment) => (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-sm" key={investment.id}>
              <p className="font-semibold text-zinc-100">{getInvestmentLabel(investment.action)}</p>
              <p className="mt-1 text-xs text-zinc-500">{formatMoney(investment.cost)} - Saison {investment.season_number}</p>
            </div>
          ))}
        </div>
      ) : null}
    </Panel>
  );
}

export function SquadHubPanel({
  overview,
  ownClub,
  snapshot,
}: {
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  ownClub: LobbyClub;
  snapshot: LobbySnapshot;
}) {
  const searchParams = useSearchParams();
  const fallbackOwnSquad = {
    club: {
      club_color: ownClub.club_color,
      club_name: ownClub.club_name,
      id: ownClub.id,
      image_url: ownClub.image_url,
      manager_name: ownClub.manager_name,
      squad_stars: ownClub.squad_stars,
    },
    injured_count: overview.squad.filter((player) => player.injured).length,
    player_count: overview.squad.length,
    squad: overview.squad,
    squad_stars: overview.finance.squad_stars,
  };
  const clubSquads = snapshot.club_squads?.length ? snapshot.club_squads : [fallbackOwnSquad];
  const requestedClubId = searchParams.get("club");
  const selectedClubId = clubSquads.some((item) => item.club.id === requestedClubId) ? requestedClubId : ownClub.id;
  const selectedSquad = clubSquads.find((item) => item.club.id === selectedClubId) ?? clubSquads[0] ?? fallbackOwnSquad;
  const ownSelected = selectedSquad.club.id === ownClub.id;
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;

  return (
    <div className="space-y-4">
      <Panel id="hub">
        <PanelHeader>
          <div>
            <PanelTitle>Kaderübersicht</PanelTitle>
            <PanelDescription>Wähle einen Verein. Dein eigener Kader ist vorausgewählt.</PanelDescription>
          </div>
          <Users size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2">
            {clubSquads.map((clubSquad) => {
              const active = clubSquad.club.id === selectedSquad.club.id;

              return (
                <Link
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition",
                    active
                      ? "border-[var(--club-color)] bg-[rgba(var(--club-rgb),0.22)] text-zinc-50"
                      : "border-zinc-800 bg-zinc-950/65 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100",
                  )}
                  href={`/games/${snapshot.game.room_code}?view=squad&club=${clubSquad.club.id}`}
                  key={clubSquad.club.id}
                >
                  <span className="max-w-[12rem] truncate">{clubSquad.club.club_name}</span>
                  <Badge tone={clubSquad.club.id === ownClub.id ? "green" : "blue"}>{clubSquad.player_count}</Badge>
                </Link>
              );
            })}
          </div>
        </div>
      </Panel>

      {ownSelected ? (
        <SquadPanel archetypesEnabled={archetypesEnabled} ownClub={ownClub} overview={overview} snapshot={snapshot} title={ownClub.club_name} />
      ) : (
        <OtherClubSquadPanel archetypesEnabled={archetypesEnabled} overview={overview} selectedSquad={selectedSquad} snapshot={snapshot} />
      )}

      {archetypesEnabled ? (
        <details className="group rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90" id="archetypes">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-zinc-100 [&::-webkit-details-marker]:hidden">
            Archetypen: wer schlägt wen?
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="px-4 pb-4">
            <ArchetypeMatchupGuide />
          </div>
        </details>
      ) : null}
    </div>
  );
}

export function OtherClubSquadPanel({
  archetypesEnabled,
  overview,
  selectedSquad,
  snapshot,
}: {
  archetypesEnabled: boolean;
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  selectedSquad: NonNullable<LobbySnapshot["club_squads"]>[number];
  snapshot: LobbySnapshot;
}) {
  const [offerTarget, setOfferTarget] = useState<ClubPlayerSnapshot | null>(null);
  const sortedSquad = [...selectedSquad.squad].sort((a, b) => {
    const posDiff = getPositionRank(a.player) - getPositionRank(b.player);
    if (posDiff !== 0) return posDiff;
    const starsDiff = Number(b.current_stars) - Number(a.current_stars);
    if (starsDiff !== 0) return starsDiff;
    return getClubPlayerDisplayName(a).localeCompare(getClubPlayerDisplayName(b), "de");
  });
  const isOffseason = isOffseasonPhase(snapshot.game.phase);
  const transfersBlocked = isOffseasonTransfersBlocked(overview.pending_effects ?? [], snapshot.game.phase);
  const managerTransfersEnabled = isOffseason && !transfersBlocked && !snapshot.transfer_market?.setup_error;
  const offeredPlayerIds = new Set((snapshot.transfer_market?.outgoing_offers ?? []).flatMap((offer) => offer.offered_club_player_id ? [offer.offered_club_player_id] : []));
  const targetedPlayerIds = new Set((snapshot.transfer_market?.outgoing_offers ?? []).map((offer) => offer.target_club_player_id));
  const ownOfferPlayers = overview.squad.filter((owned) => !offeredPlayerIds.has(owned.id));
  const transferHint = snapshot.transfer_market?.setup_error
    ? snapshot.transfer_market.setup_error
    : transfersBlocked
      ? "Manager-Transfers sind durch einen Game-Changer gesperrt."
      : isOffseason
        ? "Manager-Angebote sind in dieser Phase möglich."
        : "Angebote sind erst in der Saisonpause möglich.";

  return (
    <Panel id="roster">
      <PanelHeader>
        <div>
          <PanelTitle>{selectedSquad.club.club_name}</PanelTitle>
          <PanelDescription>{selectedSquad.club.manager_name} - {selectedSquad.player_count} von maximal {MAX_SQUAD_SIZE} Spielern im Kader.</PanelDescription>
        </div>
        <Eye size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric detail={`max. ${MAX_SQUAD_SIZE} Spieler`} icon={Users} label="Kadergröße" value={`${selectedSquad.player_count} / ${MAX_SQUAD_SIZE}`} />
        <Metric detail={`${selectedSquad.injured_count} verletzt`} icon={Sparkles} label="Kadersterne gesamt" value={formatStars(selectedSquad.squad_stars)} />
        <Metric detail="Durchschnitt pro Spieler" icon={Sparkles} label="Sterne/Spieler" value={selectedSquad.player_count > 0 ? formatStars(selectedSquad.squad_stars / selectedSquad.player_count) : "-"} />
      </div>
      {selectedSquad.squad.length > 0 ? <SquadPositionBreakdown className="mt-3" squad={selectedSquad.squad} /> : null}
      {archetypesEnabled ? (
        <SquadArchetypeOverview
          className="mt-3"
          clubName={selectedSquad.club.club_name}
          showMatchupGuide={false}
          squad={selectedSquad.squad}
        />
      ) : null}
      <div className={cn("rounded-md border p-3 text-xs", managerTransfersEnabled ? "border-emerald-800 bg-emerald-950/20 text-emerald-300" : "border-zinc-800 bg-zinc-900/60 text-zinc-400")}>
        {transferHint}
      </div>
      {selectedSquad.squad.length === 0 ? (
        <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">
          Dieser Club hat aktuell keinen Kader.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {sortedSquad.map((owned) => {
            const card = mapOwnedPlayerToCardData(owned);
            const hasOpenOffer = targetedPlayerIds.has(owned.id);

            return (
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/45 p-2" key={owned.id}>
                <PlayerCard disabled={owned.injured} player={card} showArchetypes={snapshot?.game.settings.archetypes_enabled !== false} variant="draft" />
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-zinc-400">
                  <SmallInfo label="Status" value={owned.injured ? "Verletzt" : owned.current_zone === "bench" ? "Nicht aufgestellt" : "Aufgestellt"} />
                  <SmallInfo label="Zone" value={owned.current_zone} />
                  <SmallInfo label="Stärke" value={formatStars(Number(owned.current_stars))} />
                  <SmallInfo label="Marktwert" value={formatMoney(getCardTransferMoney(card.market))} />
                </div>
                <Button
                  className="mt-2 h-8 w-full text-xs"
                  disabled={!managerTransfersEnabled || hasOpenOffer}
                  onClick={() => setOfferTarget(owned)}
                  type="button"
                  variant={managerTransfersEnabled && !hasOpenOffer ? "primary" : "outline"}
                >
                  <ArrowUpRight size={13} aria-hidden />
                  {hasOpenOffer ? "Angebot offen" : "Angebot machen"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
      {offerTarget ? (
        <TransferOfferModal
          enabled={managerTransfersEnabled}
          offerPlayers={ownOfferPlayers}
          onClose={() => setOfferTarget(null)}
          returnClubId={selectedSquad.club.id}
          snapshot={snapshot}
          target={offerTarget}
        />
      ) : null}
    </Panel>
  );
}

export function TransferOfferModal({
  enabled,
  offerPlayers,
  onClose,
  returnClubId,
  snapshot,
  target,
}: {
  enabled: boolean;
  offerPlayers: ClubPlayerSnapshot[];
  onClose: () => void;
  returnClubId: string;
  snapshot: LobbySnapshot;
  target: ClubPlayerSnapshot;
}) {
  const [offeredPlayerId, setOfferedPlayerId] = useState("none");
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;
  const defaultCashMillions = getOwnedCardTransferMillions(mapOwnedPlayerToCardData(target));
  const selectedOfferPlayer =
    offeredPlayerId === "none" ? null : (offerPlayers.find((ownPlayer) => ownPlayer.id === offeredPlayerId) ?? null);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-4 py-6">
      <div className="max-h-[calc(100dvh-3rem)] w-full max-w-3xl overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 p-4 shadow-2xl shadow-black">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-zinc-50">Angebot machen</p>
            <p className="mt-1 text-sm text-zinc-400">Wähle Geld und optional einen eigenen Spieler für den Tausch.</p>
          </div>
          <Button className="h-8 px-2" onClick={onClose} type="button" variant="outline">
            <X size={15} aria-hidden />
          </Button>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-start">
          <div className="rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Angefragt</p>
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
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Dein Spieler</p>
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
                Optional unten einen eigenen Spieler auswählen
              </div>
            )}
          </div>
        </div>

        <form action={createTransferOfferAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <input name="target_club_player_id" type="hidden" value={target.id} />
          <input name="return_view" type="hidden" value="squad" />
          <input name="return_club_id" type="hidden" value={returnClubId} />
          <label className="grid gap-1 text-xs text-zinc-400">
            Geldangebot in Mio
            <input
              className="h-10 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-lime-300"
              min={0}
              name="cash_amount_millions"
              step={1}
              type="number"
              defaultValue={defaultCashMillions}
            />
          </label>
          <label className="grid gap-1 text-xs text-zinc-400">
            Eigener Spieler optional
            <select
              className="h-10 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-lime-300"
              name="offered_club_player_id"
              onChange={(event) => setOfferedPlayerId(event.target.value)}
              value={offeredPlayerId}
            >
              <option value="none">Kein Spieler</option>
              {offerPlayers.map((ownPlayer) => (
                <option key={ownPlayer.id} value={ownPlayer.id}>
                  {getClubPlayerDisplayName(ownPlayer)} ({formatTransferPlayerMeta(ownPlayer)})
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap justify-end gap-2 pt-1 sm:col-span-2">
            <Button onClick={onClose} type="button" variant="outline">
              Abbrechen
            </Button>
            <Button disabled={!enabled} type="submit" variant="primary">
              <ArrowUpRight size={14} aria-hidden />
              Angebot senden
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

const SQUAD_POSITION_FILTERS = [
  { key: "all", label: "Alle" },
  { key: "GK", label: "TW" },
  { key: "DEF", label: "ABW" },
  { key: "MID", label: "MF" },
  { key: "ATT", label: "ANG" },
] as const;
type SquadPositionFilter = (typeof SQUAD_POSITION_FILTERS)[number]["key"];

const SQUAD_STATUS_FILTERS = [
  { key: "all", label: "Alle" },
  { key: "lineup", label: "Aufgestellt" },
  { key: "bench", label: "Bank" },
  { key: "out", label: "Fehlt" },
] as const;
type SquadStatusFilter = (typeof SQUAD_STATUS_FILTERS)[number]["key"];

const ZONE_LABELS: Record<string, string> = { GK: "Tor", DEF: "Abwehr", MID: "Mittelfeld", ATT: "Angriff", bench: "Bank" };

function FilterChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        "h-11 shrink-0 rounded-lg border px-3 text-sm font-semibold transition",
        active ? "border-zinc-100 bg-zinc-100 text-zinc-950" : "border-[var(--sc-line-strong)] text-zinc-200 hover:bg-white/5",
      )}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

export function SquadPanel({
  archetypesEnabled,
  overview,
  ownClub,
  snapshot,
  title,
}: {
  archetypesEnabled: boolean;
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  ownClub?: LobbyClub;
  snapshot?: LobbySnapshot;
  title: string;
}) {
  const [renameTarget, setRenameTarget] = useState<ClubPlayerSnapshot | null>(null);
  const [positionFilter, setPositionFilter] = useState<SquadPositionFilter>("all");
  const [statusFilter, setStatusFilter] = useState<SquadStatusFilter>("all");
  const [strongestFirst, setStrongestFirst] = useState(false);
  const totalStars = overview.finance.squad_stars;
  const seasonForFilter = Number(snapshot?.game.settings?.seasonNumber ?? 1);
  const sortedSquad = [...overview.squad].sort((a, b) => {
    const posDiff = getPositionRank(a.player) - getPositionRank(b.player);
    if (posDiff !== 0) return posDiff;
    const starsDiff = Number(b.current_stars) - Number(a.current_stars);
    if (starsDiff !== 0) return starsDiff;
    return getClubPlayerDisplayName(a).localeCompare(getClubPlayerDisplayName(b), "de");
  });
  const playerCount = overview.squad.length;
  const visibleSquad = sortedSquad
    .filter((owned) => {
      if (positionFilter === "all") return true;
      const positions = owned.player.eligible_positions?.length ? owned.player.eligible_positions : [owned.player.position];
      return positions.includes(positionFilter);
    })
    .filter((owned) => {
      if (statusFilter === "all") return true;
      const out = owned.injured || isPlayerUnavailableForSeason(seasonForFilter, owned.unavailable_until_season);
      if (statusFilter === "out") return out;
      if (out) return false;
      return statusFilter === "bench" ? owned.current_zone === "bench" : owned.current_zone !== "bench";
    })
    .sort((a, b) => (strongestFirst ? Number(b.current_stars) - Number(a.current_stars) : 0));

  const miraHealCharges = overview.staff_heals_remaining ?? 0;
  const medicalHealsRemaining = overview.medical_heals_remaining ?? 0;
  const hasMedicalHeals =
    Number.isFinite(medicalHealsRemaining) && medicalHealsRemaining > 0;
  const nlzRespecAvailable = overview.nlz_archetype_respec_available ?? false;

  return (
    <Panel id="roster">
      <PanelHeader>
        <div>
          <PanelTitle>{title}</PanelTitle>
          <PanelDescription>{playerCount} von maximal {MAX_SQUAD_SIZE} Spielern</PanelDescription>
        </div>
        <Users size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <p className="sc-num -mt-2 mb-3 text-sm text-zinc-300">
        {formatStars(totalStars)} Kadersterne · Ø {playerCount > 0 ? formatStars(totalStars / playerCount) : "–"} pro Spieler ·{" "}
        {MAX_SQUAD_SIZE - playerCount} Plätze frei
      </p>
      {miraHealCharges > 0 && (
        <div className="rounded-md border border-amber-800 bg-amber-950/30 p-3 text-xs text-amber-300">
          <p className="font-semibold">Mira Cleure aktiv — noch {miraHealCharges} Heilung(en) bis zum nächsten Spieltag</p>
          <p className="mt-0.5 text-amber-400">Klicke auf &quot;Heilen&quot; bei einem verletzten Spieler.</p>
        </div>
      )}
      {hasMedicalHeals ? (
        <div className="rounded-md border border-rose-900/60 bg-rose-950/20 p-3 text-xs text-rose-200">
          <p className="font-semibold">
            Medizin-Zentrum — {Number.isFinite(medicalHealsRemaining) ? medicalHealsRemaining : "∞"} Heilung(en) diese Saison
          </p>
        </div>
      ) : null}
      {overview.squad.length === 0 ? (
        <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">
          Noch keine Spieler im Kader. Nach dem Draft erscheinen sie hier.
        </div>
      ) : (
        <>
        <div className="mb-3 space-y-2">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Nach Position filtern">
            {SQUAD_POSITION_FILTERS.map((filter) => (
              <FilterChip active={positionFilter === filter.key} key={filter.key} label={filter.label} onClick={() => setPositionFilter(filter.key)} />
            ))}
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Nach Einsatz filtern">
            {SQUAD_STATUS_FILTERS.map((filter) => (
              <FilterChip active={statusFilter === filter.key} key={filter.key} label={filter.label} onClick={() => setStatusFilter(filter.key)} />
            ))}
            <FilterChip active={strongestFirst} label="Stärkste zuerst" onClick={() => setStrongestFirst((value) => !value)} />
          </div>
          <p className="text-xs text-[var(--sc-muted)]" aria-live="polite">
            {visibleSquad.length} von {playerCount} Spielern
          </p>
        </div>
        {visibleSquad.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--sc-line)] p-3 text-sm text-zinc-400">Kein Spieler passt zu diesem Filter.</p>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
          {visibleSquad.map((owned) => {
            const card = mapOwnedPlayerToCardData(owned);
            const seasonNumber = Number(snapshot?.game.settings?.seasonNumber ?? 1);
            const isUnavailable = isPlayerUnavailableForSeason(seasonNumber, owned.unavailable_until_season);

            return (
              <div className="min-w-0 rounded-lg border border-zinc-800 bg-zinc-900/45 p-1 sm:p-2" key={owned.id}>
                <PlayerCard disabled={owned.injured || isUnavailable} player={card} showArchetypes={archetypesEnabled} variant="draft" />
                {/* Full name: the narrow card may cut it off on phones. */}
                <p className="mt-1.5 break-words px-1 text-xs font-semibold text-zinc-100 sm:hidden">{getClubPlayerDisplayName(owned)}</p>
                <p
                  className={cn(
                    "mt-1.5 rounded-md px-2 py-1 text-center text-xs font-semibold",
                    isUnavailable || owned.injured
                      ? "bg-rose-950/60 text-rose-200"
                      : owned.current_zone === "bench"
                        ? "bg-zinc-800 text-zinc-300"
                        : "bg-emerald-950/60 text-emerald-200",
                  )}
                >
                  {isUnavailable
                    ? "Gesperrt diese Saison"
                    : owned.injured
                      ? "Verletzt"
                      : owned.current_zone === "bench"
                        ? "Bank"
                        : `Aufgestellt · ${ZONE_LABELS[owned.current_zone] ?? owned.current_zone}`}
                </p>
                {ownClub && snapshot ? (
                  <Button className="mt-2 w-full text-xs" onClick={() => setRenameTarget(owned)} size="sm" type="button" variant="outline">
                    <Pencil size={13} aria-hidden />
                    Umbenennen
                  </Button>
                ) : null}
                {owned.injured && miraHealCharges > 0 && ownClub && snapshot ? (
                  <form action={healInjuredPlayerAction} className="mt-2">
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="club_id" type="hidden" value={ownClub.id} />
                    <input name="club_player_id" type="hidden" value={owned.id} />
                    <Button className="h-7 w-full text-xs" type="submit" variant="secondary">
                      Heilen (Mira)
                    </Button>
                  </form>
                ) : null}
                {owned.injured && hasMedicalHeals && ownClub && snapshot ? (
                  <form action={healPlayerMedicalAction} className="mt-2">
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="club_id" type="hidden" value={ownClub.id} />
                    <input name="club_player_id" type="hidden" value={owned.id} />
                    <Button className="h-7 w-full text-xs" type="submit" variant="secondary">
                      Heilen (Medizin)
                    </Button>
                  </form>
                ) : null}
                {nlzRespecAvailable &&
                ownClub &&
                snapshot &&
                owned.player.metadata &&
                typeof owned.player.metadata === "object" &&
                (owned.player.metadata as Record<string, unknown>).nlz_origin === true ? (
                  <form action={respecPlayerArchetypeAction} className="mt-2 space-y-1">
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="club_id" type="hidden" value={ownClub.id} />
                    <input name="club_player_id" type="hidden" value={owned.id} />
                    <select
                      className="h-7 w-full rounded border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-200"
                      name="archetype"
                      defaultValue={owned.player.attacker_archetype ?? owned.player.defender_archetype ?? "beta"}
                    >
                      {Object.entries(ARCHETYPE_META).map(([key, meta]) => (
                        <option key={key} value={key}>
                          {meta.attackLabel} / {meta.defenseLabel}
                        </option>
                      ))}
                    </select>
                    <Button className="h-7 w-full text-xs" type="submit" variant="secondary">
                      Archetyp umschmieden (NLZ)
                    </Button>
                  </form>
                ) : null}
              </div>
            );
          })}
        </div>
        </>
      )}
      {overview.squad.length > 0 ? (
        <details className="group mt-4 rounded-xl border border-[var(--sc-line)] bg-black/20">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-semibold text-zinc-100 [&::-webkit-details-marker]:hidden">
            Kaderstatistik: Positionen{archetypesEnabled ? " und Archetypen" : ""}
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="px-3 pb-3">
            <SquadPositionBreakdown squad={overview.squad} />
            {archetypesEnabled ? (
              <SquadArchetypeOverview className="mt-3" clubName={title} showMatchupGuide={false} squad={overview.squad} />
            ) : null}
          </div>
        </details>
      ) : null}
      {renameTarget && ownClub && snapshot ? (
        <RenameClubPlayerModal
          onClose={() => setRenameTarget(null)}
          player={renameTarget}
          returnView="squad"
          snapshot={snapshot}
        />
      ) : null}
    </Panel>
  );
}

export function RenameClubPlayerModal({
  onClose,
  player,
  returnView,
  snapshot,
}: {
  onClose: () => void;
  player: ClubPlayerSnapshot;
  returnView: "lineup" | "squad" | "training" | "transfer";
  snapshot: LobbySnapshot;
}) {
  const displayName = getClubPlayerDisplayName(player);
  const hasCustomName = Boolean(player.custom_name?.trim());

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-4 py-6">
      <div className="max-h-[calc(100dvh-3rem)] w-full max-w-md overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 p-4 shadow-2xl shadow-black">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-zinc-50">Spieler umbenennen</p>
            <p className="mt-1 text-sm text-zinc-400">Original: {player.player.display_name}</p>
          </div>
          <Button className="h-8 px-2" onClick={onClose} type="button" variant="outline">
            <X size={15} aria-hidden />
          </Button>
        </div>
        <form action={renameClubPlayerAction} className="mt-4 space-y-3">
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <input name="club_player_id" type="hidden" value={player.id} />
          <input name="return_view" type="hidden" value={returnView} />
          <label className="grid gap-1 text-xs text-zinc-400">
            Anzeigename
            <input
              className="h-10 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-lime-300"
              defaultValue={displayName}
              maxLength={CLUB_PLAYER_CUSTOM_NAME_MAX_LENGTH}
              name="custom_name"
              placeholder={player.player.display_name}
            />
          </label>
          <p className="text-xs text-zinc-500">Leer speichern setzt den Namen auf den Originalnamen zurück.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={onClose} type="button" variant="outline">
              Abbrechen
            </Button>
            <Button type="submit" variant="primary">
              Speichern
            </Button>
          </div>
        </form>
        {hasCustomName ? (
          <form action={renameClubPlayerAction} className="mt-2 flex justify-end">
            <input name="game_id" type="hidden" value={snapshot.game.id} />
            <input name="room_code" type="hidden" value={snapshot.game.room_code} />
            <input name="club_player_id" type="hidden" value={player.id} />
            <input name="return_view" type="hidden" value={returnView} />
            <input name="custom_name" type="hidden" value="" />
            <Button type="submit" variant="secondary">
              Zurücksetzen
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

export function ClubCardsPanel({
  overview,
  ownClub,
  snapshot,
}: {
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  ownClub: LobbyClub;
  snapshot: LobbySnapshot;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Mitarbeiter ({overview.staff.length}/3)</PanelTitle>
            <PanelDescription>Aktive Staff-Karten des Clubs.</PanelDescription>
          </div>
          <Crown size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        {overview.staff.length === 0 ? (
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">Noch keine Mitarbeiter.</div>
        ) : (
          <div className="space-y-2">
            {overview.staff.map((staff) => (
              <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={staff.id}>
                <div className="flex items-start gap-3">
                  <StaffArt className="h-20 w-16 shrink-0 rounded-lg" name={staff.card.display_name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-zinc-100">{staff.card.display_name}</p>
                    <p className="mt-1 text-xs text-zinc-400">{describeStaffEffects(staff.card.effects)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge>{staff.card.price ? formatMoney(staff.card.price) : "Staff"}</Badge>
                    <form action={dismissStaffAction}>
                      <input name="game_id" type="hidden" value={snapshot.game.id} />
                      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                      <input name="club_id" type="hidden" value={ownClub.id} />
                      <input name="club_staff_id" type="hidden" value={staff.id} />
                      <button
                        className="rounded p-1 text-zinc-500 transition-colors hover:bg-rose-900/40 hover:text-rose-300"
                        title={`${staff.card.display_name} entlassen`}
                        type="submit"
                      >
                        <UserMinus size={14} />
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <Panel id="game-changer">
        <PanelHeader>
          <div>
            <PanelTitle>Game-Changer &amp; Effekte</PanelTitle>
            <PanelDescription>Offene Effekte, Verlauf und Geheimwaffen.</PanelDescription>
          </div>
          <Sparkles size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <PendingEffectsList
          currentSeasonNumber={overview.season_number}
          effects={overview.pending_effects ?? []}
          gameChangers={overview.game_changers}
        />
        <DrawnGameChangersList
          key={overview.season_number}
          currentSeasonNumber={overview.season_number}
          gameChangers={overview.game_changers}
          pendingEffects={overview.pending_effects ?? []}
        />
        <div className="mt-4">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Geheimwaffen</h4>
          <CardList
            empty="Keine Geheimwaffen im Bestand."
            items={overview.game_changers
              .filter((gc) => gc.card.category === "secret_weapon" && !gc.used_at)
              .map((gameChanger) => ({
                id: gameChanger.id,
                detail: gameChanger.card.description || formatEffects(gameChanger.card.effects),
                meta: "Geheimwaffe",
                title: gameChanger.card.display_name,
              }))}
          />
        </div>
      </Panel>
    </div>
  );
}

export function StaffMarketView({
  offer,
  ownClub,
  snapshot,
}: {
  offer: StaffOfferSnapshot;
  ownClub: LobbyClub;
  snapshot: LobbySnapshot;
}) {
  return (
    <Panel className="border-[var(--club-color)]" id="staff">
      <PanelHeader>
        <div>
          <PanelTitle>Mitarbeitermarkt</PanelTitle>
          <PanelDescription>Wähle einen Mitarbeiter zur Rekrutierung oder lehne beide ab.</PanelDescription>
        </div>
        <UserCheck size={18} className="text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        {offer.offered_cards.map((card) => {
          const canAfford = ownClub.money >= card.price;
          return (
            <div className="flex flex-col overflow-hidden rounded-md border border-zinc-700 bg-zinc-900/70 p-4" key={card.id}>
              <StaffArt className="-mx-4 -mt-4 mb-4 aspect-[5/4] sm:aspect-square" name={card.display_name} sizes="(min-width: 640px) 480px, 100vw" />
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-zinc-50">{card.display_name}</p>
                <Badge className={canAfford ? "" : "opacity-50"}>{formatMoney(card.price)}</Badge>
              </div>
              <p className="mt-2 text-sm text-zinc-300">{describeStaffEffects(card.effects)}</p>
              {!canAfford && <p className="mt-2 text-xs text-rose-400">Nicht genug Geld</p>}
              <form action={recruitStaffResolveAction} className="mt-auto pt-4">
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <input name="club_id" type="hidden" value={ownClub.id} />
                <input name="offer_id" type="hidden" value={offer.id} />
                <input name="chosen_card_id" type="hidden" value={card.id} />
                <Button className="w-full" disabled={!canAfford} type="submit">
                  Rekrutieren ({formatMoney(card.price)})
                </Button>
              </form>
            </div>
          );
        })}
      </div>
      <div className="mt-4">
        <form action={recruitStaffResolveAction}>
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <input name="club_id" type="hidden" value={ownClub.id} />
          <input name="offer_id" type="hidden" value={offer.id} />
          <input name="chosen_card_id" type="hidden" value="" />
          <Button className="w-full" type="submit" variant="secondary">
            Beide ablehnen
          </Button>
        </form>
      </div>
    </Panel>
  );
}

export function CardList({
  empty,
  items,
}: {
  empty: string;
  items: Array<{ detail: string; id: string; meta: string; title: string }>;
}) {
  if (items.length === 0) {
    return <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">{empty}</div>;
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={item.id}>
          <div className="flex items-start gap-3">
            <CardArt className="h-12 w-16 shrink-0 rounded" name={item.title} sizes="64px" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-zinc-100">{item.title}</p>
                <Badge>{item.meta}</Badge>
              </div>
              <p className="mt-1 text-xs text-zinc-400">{item.detail}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
