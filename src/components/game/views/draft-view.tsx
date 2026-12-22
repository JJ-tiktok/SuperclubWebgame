"use client";

import { ClipboardList, ListOrdered, Users } from "lucide-react";
import { useState } from "react";
import { makeDraftPickAction } from "@/app/games/actions/draft";
import { ArchetypeMatchupGuide } from "@/components/game/shared/archetype-matchup-guide";
import { MoodBanner } from "@/components/game/art/game-art";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { ClubBadge } from "@/components/game/club-badge";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import {
  createEmptyDraftOverviewPositionCounts,
  DRAFT_OVERVIEW_POSITIONS,
  getDraftOverviewPositionKey,
  mapDbPlayerToPlayerCardData,
} from "@/lib/lobby/draft";
import type {
  DraftPickSnapshot,
  DraftPlayerRow,
  LobbyClub,
  LobbySnapshot,
} from "@/lib/lobby/types";
import { DRAFT_SQUAD_SIZE } from "@/lib/game/rules";
import { cn } from "@/lib/utils";
import { getPositionLabel } from "@/types/player-card";


export function getDraftPlayerPositionLabel(player: DraftPlayerRow | undefined) {
  if (!player) {
    return null;
  }

  return getDraftOverviewPositionKey(player) === "UTIL"
    ? "UTIL"
    : getPositionLabel(mapDbPlayerToPlayerCardData(player).positions);
}

const POOL_POSITION_FILTERS = [
  { key: "all", label: "Alle" },
  { key: "GK", label: "TW" },
  { key: "DEF", label: "ABW" },
  { key: "MID", label: "MF" },
  { key: "ATT", label: "ANG" },
] as const;

const POSITION_SHORT: Record<string, string> = { GK: "TW", DEF: "ABW", MID: "MF", ATT: "ANG", UTIL: "Allr." };
type PoolPositionFilter = (typeof POOL_POSITION_FILTERS)[number]["key"];

function playsPosition(player: DraftPlayerRow, position: PoolPositionFilter) {
  if (position === "all") return true;
  const positions = player.eligible_positions?.length ? player.eligible_positions : [player.position];
  return positions.includes(position);
}

export function DraftView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const draft = snapshot.draft;
  const [positionFilter, setPositionFilter] = useState<PoolPositionFilter>("all");
  const [hidePicked, setHidePicked] = useState(false);

  if (!draft) {
    return (
      <div className="space-y-4">
        <ViewGuidePanel roomCode={snapshot.game.room_code} view="draft" />
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Draft</PanelTitle>
              <PanelDescription>
                {snapshot.game.phase === "lobby" || snapshot.game.phase === "draft"
                  ? "Das Draftboard wird vorbereitet."
                  : "Der Draft ist abgeschlossen."}
              </PanelDescription>
            </div>
            <ClipboardList size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-300">
            {snapshot.game.phase === "lobby"
              ? "Sobald die Spielleitung das Spiel startet, erscheint hier das Board mit 16 Spielern."
              : snapshot.game.phase === "draft"
                ? "Einen Moment, das Board wird geladen."
                : "Deine gedrafteten Spieler findest du im Kader."}
          </div>
        </Panel>
      </div>
    );
  }

  const currentTurnClub = snapshot.clubs.find((club) => club.id === draft.current_club_id);
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;
  const isMyTurn = Boolean(ownClub && draft.current_club_id === ownClub.id && snapshot.game.current_turn_club_id === ownClub.id);
  const ownSquadCount = ownClub ? draft.squad_counts[ownClub.id] ?? 0 : 0;
  const playerNames = new Map(draft.board_players.map((player) => [player.id, player.display_name]));
  const playerById = new Map(draft.board_players.map((player) => [player.id, player]));
  const clubNames = new Map(snapshot.clubs.map((club) => [club.id, club.club_name]));
  const clubById = new Map(snapshot.clubs.map((club) => [club.id, club]));
  const pickByPlayerId = new Map<string, DraftPickSnapshot>(
    draft.picks.map((pick) => [pick.playerId, pick]),
  );
  const ownPicksThisRound = ownClub ? draft.picks.filter((pick) => pick.clubId === ownClub.id) : [];
  const picksInRound = draft.pick_order_club_ids.length || snapshot.clubs.length;
  const pickInRound = Math.min(draft.picks.length + 1, picksInRound);
  // Own squad by position: earlier rounds (squad) plus picks of this round not yet in it.
  const ownPositionCounts = createEmptyDraftOverviewPositionCounts();
  const ownSquad = snapshot.club_overview?.squad ?? [];
  const squadPlayerIds = new Set(ownSquad.map((entry) => entry.player.id));
  for (const entry of ownSquad) ownPositionCounts[getDraftOverviewPositionKey(entry.player)] += 1;
  for (const pick of ownPicksThisRound) {
    const player = playerById.get(pick.playerId);
    if (player && !squadPlayerIds.has(player.id)) ownPositionCounts[getDraftOverviewPositionKey(player)] += 1;
  }
  const hasSquadData = Boolean(snapshot.club_overview);
  const draftComplete =
    !currentTurnClub && snapshot.clubs.every((club) => (draft.squad_counts[club.id] ?? 0) >= DRAFT_SQUAD_SIZE);

  const clubPositionCounts: Record<string, ReturnType<typeof createEmptyDraftOverviewPositionCounts>> = {};
  for (const club of snapshot.clubs) {
    clubPositionCounts[club.id] = createEmptyDraftOverviewPositionCounts();
  }
  for (const pick of draft.picks) {
    const player = playerById.get(pick.playerId);
    if (!player || !clubPositionCounts[pick.clubId]) {
      continue;
    }
    const key = getDraftOverviewPositionKey(player);
    clubPositionCounts[pick.clubId][key] += 1;
  }

  return (
    <div className="space-y-4">
      {draft.picks.length === 0 && draft.round_index === 0 ? <MoodBanner mood="draft" text="Reihum wählt ihr eure Spieler. Hier entsteht dein Kader." title="Der Draft beginnt" /> : null}
      <section
        aria-live="polite"
        className={cn(
          "rounded-2xl border p-4 sm:p-5",
          isMyTurn ? "border-[var(--sc-lime)] bg-[var(--sc-lime)]/10" : "border-[var(--sc-line)] bg-[var(--sc-surface)]/90",
        )}
        id="board"
      >
        <div className="flex items-center gap-3">
          {currentTurnClub ? (
            <ClubBadge clubColor={currentTurnClub.club_color} clubName={currentTurnClub.club_name} size="md" />
          ) : null}
          <div className="min-w-0">
            <p className={cn("text-xs font-bold uppercase tracking-wide", isMyTurn ? "text-[var(--sc-lime)]" : "text-[var(--sc-amber)]")}>
              {isMyTurn ? "Du bist am Zug" : currentTurnClub ? "Warten" : draftComplete ? "Draft abgeschlossen" : "Runde beendet"}
            </p>
            <h2 className="text-xl font-bold text-zinc-50 sm:text-2xl">
              {isMyTurn
                ? "Wähle einen Spieler"
                : currentTurnClub
                  ? `${currentTurnClub.club_name} wählt gerade`
                  : draftComplete
                    ? "Alle Kader sind voll"
                    : "Die nächste Runde wird vorbereitet"}
            </h2>
          </div>
        </div>
        <dl className="sc-num mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-black/25 px-2 py-2">
            <dt className="text-xs text-[var(--sc-muted)]">Runde</dt>
            <dd className="text-base font-bold text-zinc-50 sm:text-lg">{draft.round_index + 1}</dd>
          </div>
          <div className="rounded-xl bg-black/25 px-2 py-2">
            <dt className="text-xs text-[var(--sc-muted)]">Pick der Runde</dt>
            <dd className="text-base font-bold text-zinc-50 sm:text-lg">
              {pickInRound} von {picksInRound}
            </dd>
          </div>
          <div className="rounded-xl bg-black/25 px-2 py-2">
            <dt className="text-xs text-[var(--sc-muted)]">Dein Kader</dt>
            <dd className="text-base font-bold text-zinc-50 sm:text-lg">
              {ownSquadCount} von {DRAFT_SQUAD_SIZE}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-[var(--sc-muted)]">
          Boardlimit: höchstens {snapshot.game.settings.max_draft_stars} Sterne je Spieler · Reihenfolge wechselt jede Runde.
        </p>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Panel id="pool">
          <PanelHeader>
            <div>
              <PanelTitle>Verfügbare Spieler</PanelTitle>
              <PanelDescription>
                {isMyTurn
                  ? "Tippe bei einem Spieler auf „Draften“."
                  : `Du kannst stöbern. Draften geht, sobald du am Zug bist.`}
              </PanelDescription>
            </div>
            <ClipboardList size={18} className="text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          {hasSquadData ? (
            <div className="mb-3 rounded-xl border border-[var(--sc-line)] bg-black/20 p-3">
              <p className="text-xs font-semibold text-[var(--sc-muted)]">Dein Kader nach Position</p>
              <div className="sc-num mt-2 grid grid-cols-5 gap-1.5 text-center text-sm">
                {DRAFT_OVERVIEW_POSITIONS.map(({ key }) => (
                  <div
                    className={cn(
                      "rounded-lg px-1 py-1.5",
                      ownPositionCounts[key] === 0 && key !== "UTIL"
                        ? "border border-[var(--sc-amber)]/70 bg-[var(--sc-amber)]/10"
                        : "bg-zinc-900/70",
                    )}
                    key={key}
                  >
                    <p className="text-xs text-[var(--sc-muted)]">{POSITION_SHORT[key]}</p>
                    <p className="font-bold text-zinc-50">{ownPositionCounts[key]}</p>
                    {ownPositionCounts[key] === 0 && key !== "UTIL" ? (
                      <p className="text-[10px] font-semibold text-[var(--sc-amber)]">fehlt</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {POOL_POSITION_FILTERS.map((filter) => (
              <button
                aria-pressed={positionFilter === filter.key}
                className={cn(
                  "h-11 min-w-11 rounded-lg border px-3 text-sm font-semibold transition",
                  positionFilter === filter.key
                    ? "border-[var(--club-color)] bg-[var(--club-color)] text-white"
                    : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800",
                )}
                key={filter.key}
                onClick={() => setPositionFilter(filter.key)}
                type="button"
              >
                {filter.label}
              </button>
            ))}
            <label className="flex min-h-11 items-center gap-2 text-sm text-zinc-300 sm:ml-auto">
              <input className="h-5 w-5" checked={hidePicked} onChange={(event) => setHidePicked(event.target.checked)} type="checkbox" />
              Vergebene ausblenden
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:gap-3">
            {[...draft.board_players]
              .filter((player) => playsPosition(player, positionFilter) && !(hidePicked && pickByPlayerId.has(player.id)))
              // Free players first, strongest first.
              .sort(
                (a, b) =>
                  Number(pickByPlayerId.has(a.id)) - Number(pickByPlayerId.has(b.id)) ||
                  Number(b.base_stars) - Number(a.base_stars),
              )
              .map((player) => {
              const card = mapDbPlayerToPlayerCardData(player);
              const pick = pickByPlayerId.get(player.id);
              const picked = Boolean(pick);
              const isOwnPick = Boolean(pick && ownClub && pick.clubId === ownClub.id);
              const pickerClub = pick ? clubById.get(pick.clubId) : undefined;
              const canPick = isMyTurn && !picked;

              return (
                <div
                  className={cn(
                    "relative rounded-lg border bg-zinc-900/45 p-1 sm:p-2",
                    isOwnPick ? "border-[var(--club-color)]" : "border-zinc-800",
                    picked && !isOwnPick ? "opacity-55" : "",
                  )}
                  key={player.id}
                >
                  {isOwnPick ? (
                    <span className="absolute right-2 top-2 z-10 rounded-full bg-[var(--club-color)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
                      Dein Pick
                    </span>
                  ) : null}
                  <PlayerCard disabled={picked && !isOwnPick} player={card} showArchetypes={archetypesEnabled} variant="draft" />
                  {picked && pickerClub ? (
                    <div className="mt-2 flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-1.5">
                      <ClubBadge clubColor={pickerClub.club_color} clubName={pickerClub.club_name} size="sm" />
                      <span className="truncate text-xs font-medium text-zinc-200">
                        {isOwnPick ? "Du" : pickerClub.club_name}
                      </span>
                    </div>
                  ) : null}
                  {canPick ? (
                    <form action={makeDraftPickAction} className="mt-2">
                      <input name="game_id" type="hidden" value={snapshot.game.id} />
                      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                      <input name="club_id" type="hidden" value={ownClub?.id ?? ""} />
                      <input name="player_id" type="hidden" value={player.id} />
                      <Button className="w-full" type="submit">
                        Draften
                      </Button>
                    </form>
                  ) : null}
                </div>
              );
            })}
          </div>
          {archetypesEnabled ? (
            <details className="mt-4 rounded-xl border border-[var(--sc-line)] bg-black/20">
              <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold text-zinc-200">
                Archetypen: wer schlägt wen?
              </summary>
              <div className="px-3 pb-3">
                <ArchetypeMatchupGuide />
              </div>
            </details>
          ) : null}
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Kaderstand</PanelTitle>
                <PanelDescription>Picks dieser Runde je Club und Position</PanelDescription>
              </div>
              <Users size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            <div className="space-y-2">
              {snapshot.clubs.map((club) => {
                const counts = clubPositionCounts[club.id] ?? createEmptyDraftOverviewPositionCounts();
                const total = draft.squad_counts[club.id] ?? 0;
                const isOwn = club.id === ownClub?.id;
                return (
                  <div
                    key={club.id}
                    className={cn(
                      "rounded-md border p-3",
                      isOwn ? "border-[var(--club-color)] bg-zinc-900/70" : "border-zinc-800 bg-zinc-900/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-zinc-200 truncate">{club.club_name}</p>
                      <span className="shrink-0 text-xs text-zinc-400">{total} im Kader</span>
                    </div>
                    <div className="mt-2 grid grid-cols-5 gap-1 text-center text-xs">
                      {DRAFT_OVERVIEW_POSITIONS.map(({ key, label }) => (
                        <div
                          className={cn(
                            "rounded px-1 py-1",
                            key === "UTIL" ? "bg-violet-950/50" : "bg-zinc-800/70",
                          )}
                          key={key}
                        >
                          <p className={cn("font-medium", key === "UTIL" ? "text-violet-300" : "text-zinc-400")}>{POSITION_SHORT[key] ?? label}</p>
                          <p
                            className={cn(
                              "font-bold",
                              counts[key] > 0
                                ? key === "UTIL"
                                  ? "text-violet-100"
                                  : "text-zinc-100"
                                : "text-zinc-600",
                            )}
                          >
                            {counts[key]}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Deine Picks</PanelTitle>
                <PanelDescription>Runde {draft.round_index + 1}</PanelDescription>
              </div>
              <ClipboardList size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            <div className="space-y-2">
              {ownPicksThisRound.length === 0 ? (
                <p className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-sm text-zinc-400">
                  Noch kein eigener Pick in dieser Runde.
                </p>
              ) : (
                ownPicksThisRound.map((pick) => {
                  const player = playerById.get(pick.playerId);
                  const positionLabel = getDraftPlayerPositionLabel(player);

                  return (
                    <div
                      className="rounded-md border border-[var(--club-color)] bg-zinc-900/80 p-3"
                      key={`own-${pick.pickIndex}-${pick.playerId}`}
                    >
                      <p className="text-xs font-medium uppercase text-zinc-500">Pick {pick.pickIndex + 1}</p>
                      <p className="mt-1 text-sm font-semibold text-zinc-100">{playerNames.get(pick.playerId) ?? "Spieler"}</p>
                      {positionLabel ? <p className="mt-1 text-xs text-zinc-500">{positionLabel}</p> : null}
                    </div>
                  );
                })
              )}
            </div>
          </Panel>

          <Panel id="history">
            <PanelHeader>
              <div>
                <PanelTitle>Pick-Historie</PanelTitle>
                <PanelDescription>Aktuelle Runde, neueste Picks zuerst.</PanelDescription>
              </div>
              <ListOrdered size={18} className="text-[var(--club-text)]" aria-hidden />
            </PanelHeader>
            <div className="max-h-[560px] space-y-2 overflow-auto pr-1">
              {draft.picks.length === 0 ? (
                <p className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3 text-sm text-zinc-400">Noch kein Pick in dieser Runde.</p>
              ) : (
                [...draft.picks].reverse().map((pick) => {
                  const player = playerById.get(pick.playerId);
                  const pickerClub = clubById.get(pick.clubId);
                  const isOwnPick = Boolean(ownClub && pick.clubId === ownClub.id);
                  const positionLabel = getDraftPlayerPositionLabel(player);
                  const clubColor = pickerClub?.club_color && /^#[0-9a-fA-F]{6}$/.test(pickerClub.club_color)
                    ? pickerClub.club_color
                    : "#3f3f46";

                  return (
                    <div
                      className={cn(
                        "rounded-md border border-l-4 bg-zinc-900/70 p-3",
                        isOwnPick ? "border-[var(--club-color)] bg-zinc-900/80" : "border-zinc-800",
                      )}
                      key={`${pick.clubId}-${pick.playerId}`}
                      style={{ borderLeftColor: clubColor }}
                    >
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-medium uppercase text-zinc-500">Pick {pick.pickIndex + 1}</p>
                        <span className="text-zinc-600">·</span>
                        {pickerClub ? (
                          <span className="flex min-w-0 items-center gap-1.5">
                            <ClubBadge clubColor={pickerClub.club_color} clubName={pickerClub.club_name} size="sm" />
                            <span className="truncate text-xs font-medium text-zinc-300">
                              {isOwnPick ? "Du" : pickerClub.club_name}
                            </span>
                          </span>
                        ) : (
                          <span className="truncate text-xs text-zinc-500">{clubNames.get(pick.clubId) ?? "Club"}</span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-zinc-100">{playerNames.get(pick.playerId) ?? "Spieler"}</p>
                      {positionLabel ? <p className="mt-1 text-xs text-zinc-500">{positionLabel}</p> : null}
                    </div>
                  );
                })
              )}
            </div>
          </Panel>
        </div>
      </div>
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="draft" />
    </div>
  );
}
