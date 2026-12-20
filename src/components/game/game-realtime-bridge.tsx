"use client";

import { useEffect } from "react";
import { applyGameEvent, getGameStoreSeq, refetchGameSnapshot } from "@/components/game/game-store";
import type { GameEventSnapshot, LobbySnapshot } from "@/lib/lobby/types";

const SNAPSHOT_RECOVERY_DEBOUNCE_MS = 750;
const VISIBILITY_RECOVERY_AFTER_MS = 60_000;
const MIN_SNAPSHOT_POLL_MS = 15_000;
const EVENT_POLL_MS = 2_500;
// Events arrive every few seconds; the full snapshot is only a safety net.
const ACTIVE_PHASE_SNAPSHOT_POLL_MS = 60_000;

export function GameRealtimeBridge({
  currentUserId,
  currentView,
  snapshot,
}: {
  currentUserId: string;
  currentView: string;
  snapshot: LobbySnapshot;
}) {
  useEffect(() => {
    if (!currentUserId) {
      return;
    }

    let active = true;
    let recoveryInFlight = false;
    let pollInFlight = false;
    let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingRecoveryReason: string | null = null;
    const roomCode = snapshot.game.room_code;
    const snapshotPollMs = getSnapshotPollMs(snapshot.game.phase);
    let lastLiveActivityAt = Date.now();

    function handleIncomingEvent(value: unknown, fallbackReason: string) {
      lastLiveActivityAt = Date.now();
      const event = normalizeGameEvent(value);
      if (!event) {
        scheduleRecover(fallbackReason);
        return;
      }

      const result = applyGameEvent(event);
      if (result.needsRefetch) {
        scheduleRecover(`event_${event.type.toLowerCase()}`);
      }
    }

    async function recover(reason: string) {
      if (!active) {
        return;
      }

      lastLiveActivityAt = Date.now();
      await refetchGameSnapshot({ reason, roomCode, view: currentView });
    }

    function scheduleRecover(reason: string) {
      if (recoveryTimer) {
        clearTimeout(recoveryTimer);
      }

      pendingRecoveryReason = reason;
      recoveryTimer = setTimeout(() => {
        recoveryTimer = null;
        pendingRecoveryReason = null;
        if (recoveryInFlight) {
          return;
        }

        recoveryInFlight = true;
        void recover(reason).finally(() => {
          recoveryInFlight = false;
        });
      }, SNAPSHOT_RECOVERY_DEBOUNCE_MS);
    }

    // Live updates: fetch the events since the last applied sequence number.
    async function pollEvents() {
      if (!active || pollInFlight || document.visibilityState !== "visible") {
        return;
      }
      pollInFlight = true;
      try {
        const response = await fetch(`/api/games/${encodeURIComponent(roomCode)}/events?after=${getGameStoreSeq()}`, { cache: "no-store" });
        if (!active || !response.ok) {
          return;
        }
        const { events } = (await response.json()) as { events?: unknown[] };
        for (const event of events ?? []) {
          handleIncomingEvent(event, "invalid_event_payload");
        }
      } catch {
        // Offline or a deploy in progress: the next poll tries again.
      } finally {
        pollInFlight = false;
      }
    }

    const eventInterval = window.setInterval(() => void pollEvents(), EVENT_POLL_MS);
    void pollEvents();
    const pollInterval = snapshotPollMs
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") {
            scheduleRecover("configured_poll");
          }
        }, snapshotPollMs)
      : null;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") {
        return;
      }

      void pollEvents();
      if (Date.now() - lastLiveActivityAt >= VISIBILITY_RECOVERY_AFTER_MS) {
        scheduleRecover("visibility_resume");
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(eventInterval);
      if (pollInterval) {
        window.clearInterval(pollInterval);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (recoveryTimer) {
        clearTimeout(recoveryTimer);
      }
      // A phase change re-runs this effect right after the event asked for a
      // full snapshot. Do not drop that refetch, or the page keeps showing the
      // old phase's ready flags until the next safety poll.
      if (pendingRecoveryReason) {
        void refetchGameSnapshot({ reason: pendingRecoveryReason, roomCode, view: currentView }).catch(() => undefined);
      }
    };
  }, [currentUserId, currentView, snapshot.game.phase, snapshot.game.room_code]);

  return null;
}

function getConfiguredSnapshotPollMs() {
  const raw = process.env.NEXT_PUBLIC_GAME_SNAPSHOT_POLL_MS;
  const value = Number(raw ?? 0);
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return Math.max(MIN_SNAPSHOT_POLL_MS, Math.trunc(value));
}

function getSnapshotPollMs(phase: string) {
  const configured = getConfiguredSnapshotPollMs();
  if (configured > 0) {
    return configured;
  }

  if (
    phase === "draft" ||
    phase === "deadline_day" ||
    phase === "offseason_scouting" ||
    phase === "season" ||
    phase === "prematch" ||
    phase === "match" ||
    phase === "champions_league"
  ) {
    return ACTIVE_PHASE_SNAPSHOT_POLL_MS;
  }

  return 0;
}

function normalizeGameEvent(value: unknown): GameEventSnapshot | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const row = value as Record<string, unknown>;
  const type = typeof row.type === "string" ? row.type : "";
  const payload = row.payload && typeof row.payload === "object" ? row.payload as Record<string, unknown> : {};

  return {
    actor_clerk_user_id: typeof row.actor_clerk_user_id === "string" ? row.actor_clerk_user_id : null,
    created_at: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    game_id: String(row.game_id ?? ""),
    id: String(row.id ?? ""),
    payload,
    seq: Number(row.seq ?? 0),
    type: type as GameEventSnapshot["type"],
  };
}
