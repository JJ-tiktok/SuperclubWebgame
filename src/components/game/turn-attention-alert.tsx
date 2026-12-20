"use client";

import { BottomStackItem } from "@/components/game/shared/bottom-stack";
import { Bell, BellOff, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getTurnAttention } from "@/lib/lobby/turn-attention";
import type { LobbySnapshot } from "@/lib/lobby/types";

const SOUND_KEY = "superclub:turn-sound";
const soundListeners = new Set<() => void>();

function readSoundEnabled() {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "0";
  } catch {
    return true;
  }
}

function subscribeSound(listener: () => void) {
  soundListeners.add(listener);
  return () => soundListeners.delete(listener);
}

function writeSoundEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors
  }
  soundListeners.forEach((listener) => listener());
}

let audioContext: AudioContext | null = null;

function getAudioContext() {
  if (!audioContext && typeof window !== "undefined" && "AudioContext" in window) {
    audioContext = new AudioContext();
  }
  return audioContext;
}

/** Two short rising tones. Browsers only allow sound after the user has interacted with the page. */
function playTurnSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  void ctx.resume().catch(() => undefined);
  [660, 880].forEach((frequency, index) => {
    const start = ctx.currentTime + index * 0.18;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.17);
  });
}

/**
 * Tells the player when it is their turn: a banner in the game, a blinking tab
 * title while the tab is in the background, and a short sound (can be muted).
 */
export function TurnAttentionAlert({ currentUserId, snapshot }: { currentUserId: string; snapshot: LobbySnapshot }) {
  const attention = getTurnAttention(snapshot, currentUserId);
  const attentionKey = attention?.key ?? null;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const soundEnabled = useSyncExternalStore(subscribeSound, readSoundEnabled, () => true);
  const lastKeyRef = useRef<string | null | undefined>(undefined);

  // Unlock audio on the first interaction so later alerts can play.
  useEffect(() => {
    const unlock = () => void getAudioContext()?.resume().catch(() => undefined);
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // Sound for a new task (not for the one already open when the page loads).
  useEffect(() => {
    const previous = lastKeyRef.current;
    lastKeyRef.current = attentionKey;
    if (previous === undefined || !attentionKey || attentionKey === previous) return;
    if (soundEnabled) playTurnSound();
  }, [attentionKey, soundEnabled]);

  // Blink the tab title while the tab is in the background and a task is open.
  useEffect(() => {
    if (!attentionKey) return;
    const baseTitle = document.title.replace(/^🔔 Du bist dran! · /, "");
    let timer: number | undefined;
    let on = false;
    const stop = () => {
      window.clearInterval(timer);
      timer = undefined;
      document.title = baseTitle;
    };
    const update = () => {
      if (!document.hidden) {
        stop();
        return;
      }
      if (timer === undefined) {
        timer = window.setInterval(() => {
          on = !on;
          document.title = on ? `🔔 Du bist dran! · ${baseTitle}` : baseTitle;
        }, 1200);
      }
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      stop();
    };
  }, [attentionKey]);

  if (!attention || attention.key === dismissedKey) {
    return null;
  }

  return (
    <BottomStackItem>
    <div
      className="flex items-center gap-3 rounded-lg border border-lime-300/60 bg-zinc-950/95 px-4 py-3 text-sm text-zinc-100 shadow-xl shadow-black/40 backdrop-blur"
      role="status"
    >
      <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-lime-300" aria-hidden />
      <p className="min-w-0 flex-1 font-medium">{attention.message}</p>
      <button
        aria-label={soundEnabled ? "Ton aus" : "Ton an"}
        className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        onClick={() => writeSoundEnabled(!soundEnabled)}
        title={soundEnabled ? "Ton aus" : "Ton an"}
        type="button"
      >
        {soundEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
      </button>
      <button
        aria-label="Hinweis schließen"
        className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        onClick={() => setDismissedKey(attention.key)}
        type="button"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
    </BottomStackItem>
  );
}
