"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { resolveGameChangerChoiceAction } from "@/app/games/actions/game-changers";
import { CardArt } from "@/components/game/art/game-art";
import { BottomStackItem } from "@/components/game/shared/bottom-stack";
import { OPEN_CHOICE_EVENT } from "@/components/game/tasks/task-ui";
import { Button } from "@/components/ui/button";
import { getCategoryStyle } from "@/lib/game/game-changer-ui";
import { getOffseasonCardCandidates } from "@/lib/game/game-changer-effects";
import { getClubPlayerDisplayName } from "@/lib/lobby/player-names";
import type { ClubGameChangerSnapshot, ClubPlayerSnapshot } from "@/lib/lobby/types";

type ChoicePayload = {
  type?: string;
  effect_type?: string;
  stars?: number;
  delta?: number;
  filter?: string;
};

const ZONE_LABEL = { DEF: "Abwehr", MID: "Mittelfeld", ATT: "Angriff" } as const;

// "Später" is remembered per game, manager and decision for this browser tab.
const laterListeners = new Set<() => void>();

function laterStorageKey(gameId: string, userId: string) {
  return `superclub:later:${gameId}:${userId}`;
}

function readLater(key: string) {
  try {
    return window.sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeLater(key: string, ids: string[]) {
  try {
    window.sessionStorage.setItem(key, ids.join(","));
  } catch {
    // ignore storage errors
  }
  laterListeners.forEach((listener) => listener());
}

function subscribeLater(listener: () => void) {
  laterListeners.add(listener);
  return () => laterListeners.delete(listener);
}

/** Decisions put off with "Später" in this tab; null until read on the client. */
export function useLaterChoiceIds(gameId: string, userId: string) {
  const key = laterStorageKey(gameId, userId);
  const raw = useSyncExternalStore(subscribeLater, () => readLater(key), () => null);
  const ids = useMemo(() => new Set((raw ?? "").split(",").filter(Boolean)), [raw]);
  return { key, ids, ready: raw !== null };
}

function choiceTitle(choice: ClubGameChangerSnapshot) {
  const payload = (choice.choice_payload ?? {}) as ChoicePayload;
  return payload.type === "pick_offseason_card" ? "Comeback-Bonus" : choice.card.display_name;
}

/**
 * All open game-changer decisions. Shows one dialog at a time; a decision put
 * off with "Später" stays closed until it is opened again from the task list
 * or the reminder at the bottom. Resolved decisions drop out on their own.
 */
export function GameChangerChoices({
  choices,
  choicesLoaded,
  currentUserId,
  gameId,
  roomCode,
  squad,
}: {
  choices: ClubGameChangerSnapshot[];
  /** False when this snapshot did not load decisions; then nothing is cleaned up. */
  choicesLoaded: boolean;
  currentUserId: string;
  gameId: string;
  roomCode: string;
  squad: ClubPlayerSnapshot[];
}) {
  // Not ready while rendering on the server: nothing opens before the stored choice is known.
  const { key, ids: later, ready } = useLaterChoiceIds(gameId, currentUserId);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const open = (event: Event) => setOpenId((event as CustomEvent<string>).detail);
    window.addEventListener(OPEN_CHOICE_EVENT, open);
    return () => window.removeEventListener(OPEN_CHOICE_EVENT, open);
  }, []);

  // Forget decisions that are no longer open.
  useEffect(() => {
    if (!ready || !choicesLoaded) return;
    const open = new Set(choices.map((choice) => choice.id));
    const kept = [...later].filter((id) => open.has(id));
    if (kept.length !== later.size) writeLater(key, kept);
  }, [choices, choicesLoaded, key, later, ready]);

  if (!ready || choices.length === 0) return null;

  const active = choices.find((choice) => choice.id === openId) ?? choices.find((choice) => !later.has(choice.id));
  const deferred = choices.filter((choice) => later.has(choice.id) && choice.id !== active?.id);

  return (
    <>
      {active ? (
        <ChoiceDialog
          choice={active}
          gameId={gameId}
          key={active.id}
          onLater={() => {
            writeLater(key, [...new Set([...later, active.id])]);
            setOpenId(null);
          }}
          openCount={choices.length}
          roomCode={roomCode}
          squad={squad}
        />
      ) : null}
      {deferred.length > 0 && !active ? (
        <BottomStackItem>
          <button
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-[var(--sc-amber)]/70 bg-[var(--sc-surface)]/95 px-4 text-left text-sm font-semibold text-zinc-50 shadow-xl shadow-black/40 backdrop-blur"
            onClick={() => setOpenId(deferred[0].id)}
            type="button"
          >
            <span className="min-w-0 truncate">
              <span className="text-[var(--sc-amber)]">Entscheidung offen:</span> {choiceTitle(deferred[0])}
              {deferred.length > 1 ? ` (+${deferred.length - 1})` : ""}
            </span>
            <span className="shrink-0 text-[var(--sc-amber)]">Öffnen</span>
          </button>
        </BottomStackItem>
      ) : null}
    </>
  );
}

function ChoiceDialog({
  choice,
  gameId,
  onLater,
  openCount,
  roomCode,
  squad,
}: {
  choice: ClubGameChangerSnapshot;
  gameId: string;
  onLater: () => void;
  openCount: number;
  roomCode: string;
  squad: ClubPlayerSnapshot[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const payload = (choice.choice_payload ?? {}) as ChoicePayload;
  const offseasonCandidates = useMemo(
    () => (payload.type === "pick_offseason_card" ? getOffseasonCardCandidates(choice.choice_payload) : []),
    [choice.choice_payload, payload.type],
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);

  // Native modal dialog: focus stays inside, the rest of the page is inert.
  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      previous?.focus?.();
    };
  }, []);

  const sortedSquad = useMemo(
    () =>
      squad
        .slice()
        .sort((a, b) => Number(b.current_stars) - Number(a.current_stars)),
    [squad],
  );

  const requiredStars = Math.max(1, Math.trunc(Number(payload.stars ?? 0)));
  // Selection is checked against the current squad; players that left drop out.
  const selectedPlayers = sortedSquad.filter((player) => selectedIds.has(player.id));
  const selectedStars = selectedPlayers.reduce((total, player) => total + Math.trunc(Number(player.current_stars)), 0);
  const enoughStars = selectedPlayers.length > 0 && selectedStars >= requiredStars;

  const style = getCategoryStyle(
    payload.type === "pick_offseason_card" && offseasonCandidates[0]
      ? offseasonCandidates[0].category
      : (choice.card?.category ?? "good_news"),
  );

  function togglePlayer(playerId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(playerId)) {
        next.delete(playerId);
      } else {
        next.add(playerId);
      }
      return next;
    });
  }

  return (
    <dialog
      aria-labelledby={`choice-title-${choice.id}`}
      className={`m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md overflow-hidden rounded-2xl border-2 p-0 text-zinc-50 shadow-2xl backdrop:bg-black/75 ${style.bg} ${style.border}`}
      onCancel={(event) => {
        event.preventDefault();
        onLater();
      }}
      ref={dialogRef}
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className={`text-xs font-semibold uppercase tracking-wide ${style.accent}`}>
              {style.label} · Entscheidung nötig{openCount > 1 ? ` · ${openCount} offen` : ""}
            </p>
            <h2 className="mt-1 text-lg font-bold text-zinc-50" id={`choice-title-${choice.id}`}>
              {payload.type === "pick_offseason_card" ? "Comeback-Bonus: Neue Impulse" : choice.card.display_name}
            </h2>
          </div>
          <button
            className="min-h-11 shrink-0 rounded-lg border border-zinc-500 px-3 text-sm text-zinc-200 transition hover:border-zinc-300 hover:text-zinc-50"
            onClick={onLater}
            type="button"
          >
            Später
          </button>
        </div>
        <div className="overflow-y-auto px-4 pb-4 pt-3 sm:px-6">
        {payload.type === "pick_offseason_card" ? null : <CardArt className="mb-3 h-36 w-full rounded-lg sm:h-48" name={choice.card.display_name} />}
        <p className="text-sm text-zinc-200">
          {payload.type === "pick_offseason_card"
            ? "Wähle eine von zwei Game-Changer-Karten (positive Ereignisse & Geheimwaffen)."
            : choice.card.description}
        </p>

        {payload.type === "pick_offseason_card" ? (
          offseasonCandidates.length === 0 ? (
            <p className="mt-4 text-sm text-rose-300">
              Die Karten-Auswahl konnte nicht geladen werden. Bitte die Seite neu laden.
            </p>
          ) : (
          <form action={resolveGameChangerChoiceAction} className="mt-4 space-y-2">
            <input type="hidden" name="game_id" value={gameId} />
            <input type="hidden" name="room_code" value={roomCode} />
            <input type="hidden" name="club_game_changer_id" value={choice.id} />
            <input type="hidden" name="choice_type" value="pick_offseason_card" />
            {offseasonCandidates.map((candidate) => {
              const candidateStyle = getCategoryStyle(candidate.category);
              return (
                <button
                  key={candidate.card_id}
                  type="submit"
                  name="card_id"
                  value={candidate.card_id}
                  className={`flex w-full items-start gap-3 rounded border px-3 py-3 text-left transition hover:brightness-110 ${candidateStyle.bg} ${candidateStyle.border}`}
                >
                  <CardArt className="h-[4.5rem] w-24 shrink-0 rounded-lg" name={candidate.display_name} sizes="96px" />
                  <span className="flex min-w-0 flex-col">
                    <span className={`text-[11px] font-semibold uppercase ${candidateStyle.accent}`}>{candidateStyle.label}</span>
                    <span className="mt-1 text-sm font-semibold text-zinc-50">{candidate.display_name}</span>
                    <span className="mt-1 text-xs text-zinc-300">{candidate.description}</span>
                  </span>
                </button>
              );
            })}
          </form>
          )
        ) : payload.type === "pick_player" ? (
          <form action={resolveGameChangerChoiceAction} className="mt-4 space-y-2">
            <input type="hidden" name="game_id" value={gameId} />
            <input type="hidden" name="room_code" value={roomCode} />
            <input type="hidden" name="club_game_changer_id" value={choice.id} />
            <input type="hidden" name="choice_type" value="pick_player" />
            {sortedSquad.length === 0 ? (
              <p className="text-sm text-zinc-400">Kein Spieler verfügbar.</p>
            ) : null}
            {sortedSquad.map((cp) => (
              <button
                key={cp.id}
                type="submit"
                name="club_player_id"
                value={cp.id}
                className="flex w-full items-center justify-between rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-left text-sm text-zinc-100 hover:border-amber-500 hover:bg-zinc-800"
              >
                <span className="font-medium">{getClubPlayerDisplayName(cp)}</span>
                <span className="text-xs text-zinc-400">
                  {cp.player?.position ?? ""} {Number(cp.current_stars)} Sterne
                </span>
              </button>
            ))}
          </form>
        ) : payload.type === "pick_release_players" ? (
          <form action={resolveGameChangerChoiceAction} className="mt-4">
            <input type="hidden" name="game_id" value={gameId} />
            <input type="hidden" name="room_code" value={roomCode} />
            <input type="hidden" name="club_game_changer_id" value={choice.id} />
            <input type="hidden" name="choice_type" value="pick_release_players" />

            <p className="mb-3 text-sm text-zinc-300">
              Wähle Spieler zum Entlassen. Mindestens{" "}
              <span className="font-semibold text-zinc-100">{requiredStars} Sterne</span> gesamt.
            </p>

            <div className="space-y-2">
              {sortedSquad.length === 0 ? (
                <p className="text-sm text-zinc-400">Kein Spieler verfügbar.</p>
              ) : (
                sortedSquad.map((cp) => {
                  const checked = selectedIds.has(cp.id);
                  return (
                    <label
                      className={`flex cursor-pointer items-center justify-between rounded border px-3 py-2 text-sm transition ${
                        checked
                          ? "border-amber-500 bg-zinc-800 text-zinc-50"
                          : "border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500"
                      }`}
                      key={cp.id}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          checked={checked}
                          className="h-4 w-4 shrink-0 accent-amber-500"
                          name="club_player_id"
                          onChange={() => {
                            togglePlayer(cp.id);
                            setConfirming(false);
                          }}
                          type="checkbox"
                          value={cp.id}
                        />
                        <span className="truncate font-medium">{getClubPlayerDisplayName(cp)}</span>
                      </span>
                      <span className="shrink-0 pl-3 text-xs text-zinc-400">
                        {cp.player?.position ?? ""} {Number(cp.current_stars)} Sterne
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="sticky -bottom-4 -mx-4 -mb-4 mt-4 border-t border-white/10 bg-zinc-950/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-6 sm:px-6">
              <p className="text-sm text-zinc-300" aria-live="polite">
                Ausgewählt:{" "}
                <span className={enoughStars ? "font-semibold text-emerald-400" : "font-semibold text-zinc-100"}>
                  {selectedStars} von mindestens {requiredStars} Sternen
                </span>
              </p>
              {confirming && enoughStars ? (
                <div className="mt-3 rounded-xl border border-rose-500/60 bg-rose-950/50 p-3">
                  <p className="font-semibold text-rose-100">Wirklich entlassen?</p>
                  <p className="mt-1 text-sm text-rose-100/85">
                    {selectedPlayers.map((player) => `${getClubPlayerDisplayName(player)} (${Number(player.current_stars)}★)`).join(", ")} verlassen deinen Verein
                    endgültig. Das lässt sich nicht rückgängig machen.
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button onClick={() => setConfirming(false)} type="button" variant="outline">
                      Zurück
                    </Button>
                    <Button className="bg-rose-500 text-white hover:bg-rose-400" type="submit">
                      Endgültig entlassen
                    </Button>
                  </div>
                </div>
              ) : (
                <Button className="mt-3 w-full" disabled={!enoughStars} onClick={() => setConfirming(true)} type="button">
                  {selectedPlayers.length === 0
                    ? `Spieler mit mindestens ${requiredStars} Sternen wählen`
                    : `${selectedPlayers.length} Spieler entlassen · ${selectedStars} Sterne`}
                </Button>
              )}
            </div>
          </form>
        ) : payload.type === "pick_zone" ? (
          <form action={resolveGameChangerChoiceAction} className="mt-4 grid grid-cols-3 gap-2">
            <input type="hidden" name="game_id" value={gameId} />
            <input type="hidden" name="room_code" value={roomCode} />
            <input type="hidden" name="club_game_changer_id" value={choice.id} />
            <input type="hidden" name="choice_type" value="pick_zone" />
            {(["DEF", "MID", "ATT"] as const).map((zone) => (
              <Button key={zone} type="submit" name="zone" value={zone} variant="secondary">
                {ZONE_LABEL[zone]} {(payload.delta ?? 0) >= 0 ? "+" : ""}{payload.delta ?? 0}
              </Button>
            ))}
          </form>
        ) : (
          <p className="mt-3 text-sm text-zinc-400">Unbekannter Auswahltyp.</p>
        )}
        </div>
      </div>
    </dialog>
  );
}
