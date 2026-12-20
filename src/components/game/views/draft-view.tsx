"use client";

import {
  ClipboardList,
  ListOrdered,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import { makeDraftPickAction } from "@/app/games/actions/draft";
import { ArchetypeMatchupGuide } from "@/components/game/shared/archetype-matchup-guide";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Metric } from "@/components/game/shared/metric";
import { ClubBadge } from "@/components/game/club-badge";
import { PlayerCard } from "@/components/player-card/PlayerCard";
import { Badge } from "@/components/ui/badge";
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
  { key: "DEF", label: "DEF" },
  { key: "MID", label: "MID" },
  { key: "ATT", label: "ATT" },
] as const;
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
        <Panel className="border-[var(--club-border)] bg-zinc-950/85">
          <PanelHeader>
            <div>
              <PanelTitle>Draft</PanelTitle>
              <PanelDescription>Das Draftboard wird vorbereitet.</PanelDescription>
            </div>
            <ClipboardList size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4 text-sm text-zinc-300">
            Starte das Spiel aus der Lobby heraus. Danach erzeugt der Server automatisch ein Board mit 16 Spielern.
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
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="draft" />
      <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="board">
        <PanelHeader>
          <div>
            <PanelTitle>Draft Board</PanelTitle>
            <PanelDescription>
              Runde {draft.round_index + 1} - Pick {Math.min(draft.current_pick_index + 1, 16)} von 16
            </PanelDescription>
          </div>
          <Badge tone="green">{draft.picks.length}/16 Picks</Badge>
        </PanelHeader>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Metric
            detail={isMyTurn ? "Du kannst jetzt picken" : "wartet auf Manager"}
            icon={ListOrdered}
            label="Am Zug"
            value={currentTurnClub?.club_name ?? "Draft abgeschlossen"}
          />
          <Metric detail="eigener Kader" icon={Users} label="Kader" value={`${ownSquadCount}/16`} />
          <Metric
            detail="Lobby-Einstellung"
            icon={Sparkles}
            label="Boardlimit"
            value={`Max ${snapshot.game.settings.max_draft_stars} Sterne`}
          />
          <Metric detail="rotierende Reihenfolge" icon={ClipboardList} label="Runde" value={String(draft.round_index + 1)} />
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="pool">
          <PanelHeader>
            <div>
              <PanelTitle>Verfügbare Spieler</PanelTitle>
              <PanelDescription>
                {isMyTurn ? "Wähle eine Karte für deinen Kader." : `Wartet auf ${currentTurnClub?.club_name ?? "den nächsten Pick"}.`}
              </PanelDescription>
            </div>
            <ClipboardList size={18} className="text-[var(--club-color)]" aria-hidden />
          </PanelHeader>
          {archetypesEnabled ? <ArchetypeMatchupGuide className="mb-4" /> : null}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {POOL_POSITION_FILTERS.map((filter) => (
              <button
                aria-pressed={positionFilter === filter.key}
                className={cn(
                  "h-8 rounded-md border px-3 text-xs font-semibold transition",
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
            <label className="ml-auto flex items-center gap-2 text-xs text-zinc-400">
              <input checked={hidePicked} onChange={(event) => setHidePicked(event.target.checked)} type="checkbox" />
              Vergebene ausblenden
            </label>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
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
                    "relative rounded-lg border bg-zinc-900/45 p-2",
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
                  <form action={makeDraftPickAction} className="mt-2">
                    <input name="game_id" type="hidden" value={snapshot.game.id} />
                    <input name="room_code" type="hidden" value={snapshot.game.room_code} />
                    <input name="club_id" type="hidden" value={ownClub?.id ?? ""} />
                    <input name="player_id" type="hidden" value={player.id} />
                    <Button className="w-full" disabled={!canPick} type="submit" variant={canPick ? "primary" : "outline"}>
                      {picked
                        ? isOwnPick
                          ? "Dein Pick"
                          : `→ ${pickerClub?.club_name ?? "Gedraftet"}`
                        : canPick
                          ? "Draften"
                          : "Nicht am Zug"}
                    </Button>
                  </form>
                </div>
              );
            })}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="border-[var(--club-border)] bg-zinc-950/85">
            <PanelHeader>
              <div>
                <PanelTitle>Kaderstand</PanelTitle>
                <PanelDescription>Picks pro Position je Club</PanelDescription>
              </div>
              <Users size={18} className="text-[var(--club-color)]" aria-hidden />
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
                      <span className="shrink-0 text-xs text-zinc-500">{total} Picks</span>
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
                          <p className={cn("font-medium", key === "UTIL" ? "text-violet-300" : "text-zinc-400")}>{label}</p>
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

          <Panel className="border-[var(--club-border)] bg-zinc-950/85">
            <PanelHeader>
              <div>
                <PanelTitle>Deine Picks</PanelTitle>
                <PanelDescription>Runde {draft.round_index + 1}</PanelDescription>
              </div>
              <ClipboardList size={18} className="text-[var(--club-color)]" aria-hidden />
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

          <Panel className="border-[var(--club-border)] bg-zinc-950/85" id="history">
            <PanelHeader>
              <div>
                <PanelTitle>Pick-Historie</PanelTitle>
                <PanelDescription>Aktuelle Runde, neueste Picks zuerst.</PanelDescription>
              </div>
              <ListOrdered size={18} className="text-[var(--club-color)]" aria-hidden />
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
    </div>
  );
}
