"use client";

import {
  Building2,
  ClipboardList,
  Crown,
  Dumbbell,
  Eye,
  ListOrdered,
  MapIcon,
  ShoppingCart,
  Sparkles,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  advancePhaseAction,
} from "@/app/games/actions/lobby";
import {
  trainPlayerAction,
} from "@/app/games/actions/offseason";
import {
  buyScoutedPlayerAction,
  drawScoutingPlayerAction,
  passAllScoutedPlayersAction,
  passScoutedPlayerAction,
} from "@/app/games/actions/scouting";
import {
  formatSavedAt,
  formatStars,
  getScoutingCheckLabel,
  getTrainingDisabledLabel,
} from "@/components/game/lib/dashboard-helpers";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric, SmallInfo } from "@/components/game/shared/metric";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import {
  mapDbPlayerToPlayerCardData,
} from "@/lib/lobby/draft";
import {
  canBuyScoutedPlayer,
  getScoutingActionLabel,
  getScoutingPurchasePrice,
  isOffseasonTransfersBlocked,
  canDrawScoutingPlayer,
  canResolveScoutedPlayer,
  SCOUTING_PILES,
} from "@/lib/lobby/scouting";
import { canTrainOwnedPlayer, getTrainingEventPresentation } from "@/lib/lobby/training";
import { resolvePlayerSkillDisplayMax } from "@/lib/lobby/player-market";
import { isNlzOriginPlayer } from "@/lib/lobby/youth-generator";
import {
  mapOwnedPlayerToCardData,
} from "@/lib/lobby/player-card-mapper";
import {
  getClubPlayerDisplayName,
} from "@/lib/lobby/player-names";
import type {
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";
import { cn } from "@/lib/utils";



export function TrainingView({
  isHost,
  ownClub,
  snapshot,
}: {
  isHost: boolean;
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
}) {
  const [testMode, setTestMode] = useState(false);
  const overview = snapshot.club_overview;

  if (!ownClub || !overview) {
    return (
      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Training</PanelTitle>
            <PanelDescription>Clubdaten werden geladen.</PanelDescription>
          </div>
          <Dumbbell size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
      </Panel>
    );
  }

  const status = overview.training.status;
  const trainingEnabled = snapshot.game.phase === "off_season" || snapshot.game.phase === "offseason_training" || (isHost && testMode);
  const trainedClubPlayerIds = new Set(overview.training.events.map((event) => event.club_player_id));
  const latestEvents = [...overview.training.events].slice(0, 8);
  const diceCounts = [1, 2, 3, 4, 5, 6].map((roll) => ({
    count: overview.training.events.filter((event) => event.dice_roll === roll).length,
    roll,
  }));

  return (
    <div className="space-y-4">
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="training" />
      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="center">
        <PanelHeader>
          <div>
            <PanelTitle>Trainingszentrum</PanelTitle>
            <PanelDescription>
              1W6 je Spieler: Bei Erfolg wird der Wurf zum neuen Sternwert (begrenzt durch max. Steigerung und Skill-Maximum).
            </PanelDescription>
          </div>
          <Dumbbell size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Metric detail="Vereinsgelaende" icon={Building2} label="Training Level" value={`${status.training_level}/4`} />
          <Metric detail="Spieler pro Trainingsphase" icon={Users} label="Kapazitaet" value={`${status.attempts_used}/${status.capacity_players}`} />
          <Metric detail="Cap pro Spieler in dieser Phase" icon={Sparkles} label="Max Steigerung" value={`+${status.max_gain_per_player}`} />
          <Metric
            detail={status.training_level >= 4 ? "Level-4-Regel" : "ab Level 4"}
            icon={Crown}
            label="Garantierter Stern"
            value={status.guaranteed_bonus_available ? "verfuegbar" : status.guaranteed_bonus_used ? "genutzt" : "nein"}
          />
        </div>
        <div className="mt-4 flex flex-col gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-zinc-100">
              {trainingEnabled ? "Training ist aktiv" : "Training ist in dieser Phase gesperrt"}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Regulär aktiv in der Off-Season. Host-Testmodus erlaubt Smoke-Tests im aktuellen Spielstand.
            </p>
          </div>
          {isHost ? (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200">
              <input
                checked={testMode}
                className="h-4 w-4 accent-lime-300"
                onChange={(event) => setTestMode(event.target.checked)}
                type="checkbox"
              />
              Testmodus
            </label>
          ) : null}
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="squad">
          <PanelHeader>
            <div>
              <PanelTitle>Kadertraining</PanelTitle>
              <PanelDescription>Trainiere jeden Spieler hoechstens einmal in dieser Trainingsphase.</PanelDescription>
            </div>
            <Sparkles size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          {overview.squad.length === 0 ? (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">
              Noch keine Spieler im Kader. Nach dem Draft kannst du hier trainieren.
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
              {[...overview.squad]
                .sort((a, b) => {
                  const aStars = Math.trunc(Number(a.current_stars));
                  const bStars = Math.trunc(Number(b.current_stars));
                  const aTrainable = canTrainOwnedPlayer({
                    alreadyTrained: trainedClubPlayerIds.has(a.id),
                    attemptsUsed: status.attempts_used,
                    capacityPlayers: status.capacity_players,
                    currentStars: aStars,
                    injured: a.injured,
                    skillMax: Math.trunc(Number(a.player.skill_max ?? aStars)),
                  }).ok;
                  const bTrainable = canTrainOwnedPlayer({
                    alreadyTrained: trainedClubPlayerIds.has(b.id),
                    attemptsUsed: status.attempts_used,
                    capacityPlayers: status.capacity_players,
                    currentStars: bStars,
                    injured: b.injured,
                    skillMax: Math.trunc(Number(b.player.skill_max ?? bStars)),
                  }).ok;
                  if (aTrainable !== bTrainable) return aTrainable ? -1 : 1;
                  return aStars - bStars;
                })
                .map((owned) => {
                const card = mapOwnedPlayerToCardData(owned);
                const currentStars = Math.trunc(Number(owned.current_stars));
                const skillMax = resolvePlayerSkillDisplayMax({
                  baseStars: owned.player.base_stars,
                  currentStars,
                  potentialStars: owned.player.potential_stars,
                  skillMax: owned.player.skill_max,
                });
                const check = canTrainOwnedPlayer({
                  alreadyTrained: trainedClubPlayerIds.has(owned.id),
                  attemptsUsed: status.attempts_used,
                  capacityPlayers: status.capacity_players,
                  currentStars,
                  injured: owned.injured,
                  skillMax,
                });
                const canTrain = trainingEnabled && check.ok;

                return (
                  <div className={cn("rounded-lg border border-zinc-800 bg-zinc-900/45 p-2", trainedClubPlayerIds.has(owned.id) ? "ring-1 ring-lime-300/40" : "")} key={owned.id}>
                    <PlayerCard disabled={owned.injured} player={card} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-zinc-400">
                      <SmallInfo label="Aktuell" value={`${currentStars} Sterne`} />
                      <SmallInfo label="Maximum" value={`${skillMax} Sterne`} />
                    </div>
                    <form action={trainPlayerAction} className="mt-2">
                      <input name="game_id" type="hidden" value={snapshot.game.id} />
                      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                      <input name="club_player_id" type="hidden" value={owned.id} />
                      <input name="allow_test_mode" type="hidden" value={testMode ? "true" : "false"} />
                      <Button className="w-full" disabled={!canTrain} title={canTrain ? "1W6 Training ausloesen" : getTrainingDisabledLabel(trainingEnabled, check)} type="submit" variant={canTrain ? "primary" : "outline"}>
                        {canTrain ? "Trainieren" : getTrainingDisabledLabel(trainingEnabled, check)}
                      </Button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="log">
          <PanelHeader>
            <div>
              <PanelTitle>Trainingslog</PanelTitle>
              <PanelDescription>Neueste Wuerfelproben in dieser Phase.</PanelDescription>
            </div>
            <ListOrdered size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          <div className="space-y-2">
            {latestEvents.length === 0 ? (
              <p className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-sm text-zinc-400">Noch kein Training in dieser Phase.</p>
            ) : (
              latestEvents.map((event) => {
                const owned = overview.squad.find((player) => player.id === event.club_player_id);
                const presentation = getTrainingEventPresentation({
                  ...event,
                  nlzOrigin: owned ? isNlzOriginPlayer(owned.player.metadata) : false,
                });

                return (
                  <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={event.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-zinc-100">{owned ? getClubPlayerDisplayName(owned) : "Spieler"}</p>
                        <p className="mt-1 text-xs text-zinc-500">{formatSavedAt(event.created_at)}</p>
                      </div>
                      <Badge tone={presentation.badgeTone}>Wurf {event.dice_roll}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-zinc-400">
                      {formatStars(event.before_stars)} {"->"} {formatStars(event.after_stars)} Sterne
                      {presentation.detailSuffix}
                    </p>
                  </div>
                );
              })
            )}
          </div>
          <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-900/70 p-3">
            <p className="text-xs font-medium uppercase text-zinc-500">Wuerfelverteilung</p>
            <div className="mt-3 grid grid-cols-6 gap-2">
              {diceCounts.map((item) => (
                <div className="rounded-md border border-zinc-800 bg-zinc-950/70 p-2 text-center" key={item.roll}>
                  <p className="text-sm font-black text-zinc-50">{item.roll}</p>
                  <p className="mt-1 text-[11px] text-zinc-500">{item.count}x</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">
              Jeder Wurf hat 16,7 Prozent. Fortschritt entsteht nur, wenn der Wurf ueber dem aktuellen Sternwert liegt; der neue Wert ist der Wurf, begrenzt durch max. Steigerung (+Trainingslevel) und Skill-Maximum. Ab Trainingslevel 4 rettet ein Bonus den ersten Fehlwurf (+1 Stern). NLZ-Talente mit Akademie Level 3+ erhalten bei einem Fehlwurf ebenfalls +1 Stern.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}

export function ScoutingView({ isHost, ownClub, snapshot }: { isHost: boolean; ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const searchParams = useSearchParams();
  const scoutingError = searchParams.get("scouting_error");
  const scouting = snapshot.scouting;
  const overview = snapshot.club_overview;

  if (!ownClub || !overview || !scouting) {
    return (
      <Panel className="border-[var(--club-border)] bg-zinc-950/85">
        <PanelHeader>
          <div>
            <PanelTitle>Scouting</PanelTitle>
            <PanelDescription>Scoutingdaten werden vorbereitet.</PanelDescription>
          </div>
          <MapIcon size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
        <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-400">
          Scouting ist aktiv in der Off-Season.
        </div>
      </Panel>
    );
  }

  const ownStatus = scouting.status_by_club_id[ownClub.id];
  const ownDraws = scouting.draws.filter((draw) => draw.club_id === ownClub.id);
  const ownOpenDraws = ownDraws.filter((draw) => draw.status === "drawn");
  const allOwnCardsDrawn = ownStatus.draw_count >= ownStatus.capacity;
  const ownFinished = allOwnCardsDrawn && ownOpenDraws.length === 0;
  const finishedCount = Object.values(scouting.status_by_club_id).filter((s) => s.finished).length;
  const totalCount = snapshot.clubs.length;
  const drawCheck = canDrawScoutingPlayer({
    drawnCount: ownStatus.draw_count,
    ownClubId: ownClub.id,
    scoutingCapacity: ownStatus.capacity,
  });
  const canDraw = drawCheck.ok;

  return (
    <div className="space-y-4">
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="scouting" />
      {scoutingError ? (
        <div className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
          Kauf nicht moeglich: {getScoutingActionLabel(scoutingError)}
        </div>
      ) : null}
      {scouting.all_finished ? (
        <div className="rounded-md border border-emerald-800 bg-emerald-950/40 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-100">Alle Clubs haben gescoutet</p>
              <p className="mt-1 text-xs text-emerald-200/75">Der Host kann die Phase jetzt fortsetzen.</p>
            </div>
            {isHost ? (
              <form action={advancePhaseAction}>
                <input name="game_id" type="hidden" value={snapshot.game.id} />
                <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                <Button type="submit">
                  <ListOrdered size={16} aria-hidden />
                  Phase fortsetzen
                </Button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}

      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="network">
        <PanelHeader>
          <div>
            <PanelTitle>Scouting Network</PanelTitle>
            <PanelDescription>Ziehe Karten, kaufe oder passe — alle Clubs spielen gleichzeitig.</PanelDescription>
          </div>
          <MapIcon size={18} className="text-[var(--club-color)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Metric detail="Clubs abgeschlossen" icon={ListOrdered} label="Fortschritt" value={`${finishedCount}/${totalCount}`} />
          <Metric detail="Vereinsgelaende" icon={Eye} label="Scouting Level" value={`${ownClub.scouting_level ?? 1}/4`} />
          <Metric detail="eigene Ziehungen" icon={ClipboardList} label="Gezogen" value={`${ownStatus.draw_count}/${ownStatus.capacity}`} />
          <Metric detail="offene Entscheidungen" icon={ShoppingCart} label="Auslage" value={`${ownOpenDraws.length}`} />
          <Metric detail="im Transfermarkt" icon={UserMinus} label="Verkaeufe" value={`${ownStatus.sales_count}/2`} />
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Panel className="overflow-hidden border-[var(--club-border)] bg-zinc-950/85" id="draws">
          <PanelHeader>
            <div>
              <PanelTitle>The World of Scouting</PanelTitle>
              <PanelDescription>
                {ownFinished ? "Du hast alle Karten gezogen und entschieden." : allOwnCardsDrawn ? "Entscheide ueber deine Auslage." : "Waehle einen Stapel fuer die naechste Karte."}
              </PanelDescription>
            </div>
            <Badge tone={ownFinished ? "blue" : canDraw ? "green" : "neutral"}>{ownStatus.draw_count}/{ownStatus.capacity}</Badge>
          </PanelHeader>
          <div className="relative overflow-hidden rounded-lg border border-emerald-900/70 bg-[radial-gradient(circle_at_50%_45%,rgba(16,185,129,0.20),transparent_21rem),linear-gradient(135deg,#07110d,#071522_58%,#050609)] p-4">
            <div className="pointer-events-none absolute left-[16%] top-[28%] h-20 w-32 rounded-full border border-emerald-500/20 bg-emerald-400/5 blur-sm" />
            <div className="pointer-events-none absolute right-[18%] top-[42%] h-28 w-36 rounded-full border border-sky-500/20 bg-sky-400/5 blur-sm" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {SCOUTING_PILES.map((pile, index) => (
                <form action={drawScoutingPlayerAction} key={pile.key}>
                  <input name="game_id" type="hidden" value={snapshot.game.id} />
                  <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                  <input name="club_id" type="hidden" value={ownClub.id} />
                  <input name="pile_key" type="hidden" value={pile.key} />
                  <button
                    className={cn(
                      "group relative h-36 w-full overflow-hidden rounded-lg border border-sky-800/70 bg-slate-950/80 p-4 text-left shadow-lg transition",
                      canDraw ? "hover:-translate-y-0.5 hover:border-lime-300/80 hover:bg-slate-900" : "opacity-55",
                    )}
                    disabled={!canDraw}
                    title={canDraw ? "Spieler scouten" : getScoutingCheckLabel(drawCheck)}
                    type="submit"
                  >
                    <span className="absolute right-4 top-4 rounded-md border border-sky-700 bg-sky-950 px-2 py-1 text-xs font-semibold text-sky-100">
                      Stapel {index + 1}
                    </span>
                    <span className="mt-12 block text-lg font-black text-zinc-50">{pile.label}</span>
                    <span className="mt-1 block text-xs text-zinc-500">Random Player Base</span>
                    <span className="absolute bottom-4 left-4 right-4 h-2 rounded-full bg-sky-950">
                      <span className="block h-2 rounded-full bg-lime-300 transition group-hover:w-full" style={{ width: canDraw ? "58%" : "20%" }} />
                    </span>
                  </button>
                </form>
              ))}
            </div>
          </div>
        </Panel>

        <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="progress">
          <PanelHeader>
            <div>
              <PanelTitle>Fortschritt</PanelTitle>
              <PanelDescription>Erst ziehen, dann kaufen oder passen.</PanelDescription>
            </div>
            <ListOrdered size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          <div className="space-y-3">
            {snapshot.clubs.map((club) => {
              const status = scouting.status_by_club_id[club.id];
              const isOwn = club.id === ownClub.id;

              return (
                <div className={cn("rounded-md border p-3", isOwn ? "border-[var(--club-border)] bg-zinc-900/70" : "border-zinc-800 bg-zinc-900/40")} key={club.id}>
                  <div className="flex items-center justify-between gap-3">
                    <p className={cn("text-sm font-semibold", isOwn ? "text-[var(--club-color)]" : "text-zinc-100")}>{club.club_name}</p>
                    <Badge tone={status?.finished ? "blue" : "neutral"}>
                      {status?.finished ? "fertig" : "laeuft"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {status?.draw_count ?? 0}/{status?.capacity ?? 0} gezogen · {status?.bought_count ?? 0} gekauft · {status?.passed_count ?? 0} gepasst
                  </p>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <ScoutingDrawsPanel ownClub={ownClub} overview={overview} scouting={scouting} snapshot={snapshot} />
    </div>
  );
}

export function ScoutingDrawsPanel({
  ownClub,
  overview,
  scouting,
  snapshot,
}: {
  ownClub: LobbyClub;
  overview: NonNullable<LobbySnapshot["club_overview"]>;
  scouting: NonNullable<LobbySnapshot["scouting"]>;
  snapshot: LobbySnapshot;
}) {
  const ownStatus = scouting.status_by_club_id[ownClub.id];
  const ownDraws = scouting.draws.filter((draw) => draw.club_id === ownClub.id);
  const allOwnCardsDrawn = ownStatus.draw_count >= ownStatus.capacity;
  const ownOpenDraws = ownDraws.filter((d) => d.status === "drawn");
  const canPassAll = allOwnCardsDrawn && ownOpenDraws.length > 1;

  // Order clubs: own first, then others alphabetically
  const orderedClubs = [
    ownClub,
    ...snapshot.clubs.filter((c) => c.id !== ownClub.id).sort((a, b) => a.club_name.localeCompare(b.club_name)),
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-zinc-100">Scouting-Auslagen</p>
          <p className="text-xs text-zinc-500">Jeder Verein hat seine eigene Auslage.</p>
        </div>
        <div className="flex items-center gap-3">
          {canPassAll ? (
            <form action={passAllScoutedPlayersAction}>
              <input name="game_id" type="hidden" value={snapshot.game.id} />
              <input name="room_code" type="hidden" value={snapshot.game.room_code} />
              <Button size="sm" type="submit" variant="outline">
                <X size={13} aria-hidden />
                Rest passen ({ownOpenDraws.length})
              </Button>
            </form>
          ) : null}
          <Eye size={18} className="text-zinc-500" aria-hidden />
        </div>
      </div>

      {orderedClubs.map((club) => {
        const isOwn = club.id === ownClub.id;
        const clubDraws = scouting.draws.filter((d) => d.club_id === club.id);
        const clubStatus = scouting.status_by_club_id[club.id];

        return (
          <Panel
            className={cn(
              "overflow-hidden",
              isOwn ? "border-[var(--club-border)] bg-zinc-950/85" : "border-zinc-800 bg-zinc-900/40",
            )}
            key={club.id}
          >
            <PanelHeader>
              <div>
                <PanelTitle className={isOwn ? "text-[var(--club-color)]" : undefined}>
                  {club.club_name}
                  {isOwn ? " (Du)" : ""}
                </PanelTitle>
                <PanelDescription>
                  {clubStatus?.draw_count ?? 0}/{clubStatus?.capacity ?? 0} gezogen · {clubStatus?.bought_count ?? 0} gekauft · {clubStatus?.passed_count ?? 0} gepasst
                </PanelDescription>
              </div>
              <Badge tone={clubStatus?.finished ? "blue" : "neutral"}>
                {clubStatus?.finished ? "fertig" : "laeuft"}
              </Badge>
            </PanelHeader>

            {clubDraws.length === 0 ? (
              <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-xs text-zinc-500">
                Noch keine Karten gezogen.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {clubDraws.map((draw) => {
                  const card = mapDbPlayerToPlayerCardData(draw.player);
                  const pendingEffects = overview.pending_effects ?? [];
                  const purchasePrice = getScoutingPurchasePrice(card.market.scoutingFee * 1_000_000, pendingEffects);
                  const buyCheck = canBuyScoutedPlayer({
                    drawnCount: ownDraws.length,
                    money: overview.finance.money,
                    ownClubId: ownClub.id,
                    playerPrice: purchasePrice,
                    scoutingCapacity: ownStatus.capacity,
                    squadSize: overview.squad.length,
                    transfersBlocked: isOffseasonTransfersBlocked(pendingEffects, snapshot.game.phase),
                  });
                  const resolveCheck = canResolveScoutedPlayer({
                    drawnCount: ownDraws.length,
                    ownClubId: ownClub.id,
                    scoutingCapacity: ownStatus.capacity,
                  });
                  const canBuy = isOwn && draw.status === "drawn" && buyCheck.ok;
                  const canPass = isOwn && draw.status === "drawn" && resolveCheck.ok;

                  return (
                    <div className={cn("rounded-lg border border-zinc-800 bg-zinc-900/45 p-2", draw.status !== "drawn" ? "opacity-60" : "")} key={draw.id}>
                      <div className="mb-2">
                        <Badge tone={draw.status === "bought" ? "green" : draw.status === "passed" ? "red" : "blue"}>{draw.status}</Badge>
                      </div>
                      <PlayerCard disabled={draw.status !== "drawn"} player={card} showArchetypes={snapshot.game.settings.archetypes_enabled !== false} variant="draft" />
                      {isOwn && draw.status === "drawn" ? (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <form action={buyScoutedPlayerAction}>
                            <input name="game_id" type="hidden" value={snapshot.game.id} />
                            <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                            <input name="draw_id" type="hidden" value={draw.id} />
                            <Button className="w-full" disabled={!canBuy} size="sm" title={canBuy ? "Spieler kaufen" : getScoutingCheckLabel(buyCheck)} type="submit">
                              <ShoppingCart size={14} aria-hidden />
                              Kaufen
                            </Button>
                          </form>
                          <form action={passScoutedPlayerAction}>
                            <input name="game_id" type="hidden" value={snapshot.game.id} />
                            <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                            <input name="draw_id" type="hidden" value={draw.id} />
                            <Button className="w-full" disabled={!canPass || !allOwnCardsDrawn} size="sm" type="submit" variant="outline">
                              <X size={14} aria-hidden />
                              Passen
                            </Button>
                          </form>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
