"use client";

import { Music } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { formatMusicSettings, getMusicTrack, parseMusicSettings, type MusicSettings, type MusicTrack } from "@/lib/game/music";
import type { LobbyPhase } from "@/lib/lobby/types";

const MUSIC_KEY = "superclub:music";
const FADE_MS = 1500;
const TICK_MS = 50;

const listeners = new Set<() => void>();
/** Used when the browser blocks its storage. */
let fallback: string | null = null;

function readRaw() {
  try {
    return window.localStorage.getItem(MUSIC_KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function writeSettings(settings: MusicSettings) {
  fallback = formatMusicSettings(settings);
  try {
    window.localStorage.setItem(MUSIC_KEY, fallback);
  } catch {
    // ignore storage errors
  }
  listeners.forEach((listener) => listener());
}

function useMusicSettings() {
  return parseMusicSettings(useSyncExternalStore(subscribe, readRaw, () => null));
}

type Channel = { audio: HTMLAudioElement; gain: number };
const channels = new Map<MusicTrack, Channel>();
let wanted: MusicTrack | null = null;
let volume = 0;
let timer: number | undefined;

function fade() {
  let moving = false;
  channels.forEach((channel, track) => {
    const target = track === wanted ? 1 : 0;
    const step = TICK_MS / FADE_MS;
    // The new piece waits at zero until the browser lets it play.
    if (target === 1 && channel.audio.paused) return;
    channel.gain = target > channel.gain ? Math.min(target, channel.gain + step) : Math.max(target, channel.gain - step);
    channel.audio.volume = channel.gain * volume;
    if (channel.gain !== target) moving = true;
    else if (target === 0 && !channel.audio.paused) channel.audio.pause();
  });
  if (!moving) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

function startFade() {
  timer ??= window.setInterval(fade, TICK_MS);
}

/** Starts the wanted piece. Browsers refuse this before the first click; it is tried again then. */
function resume() {
  if (!wanted || document.hidden) return;
  let channel = channels.get(wanted);
  if (!channel) {
    const audio = new Audio(`/audio/${wanted}.mp3`);
    audio.loop = true;
    audio.volume = 0;
    channel = { audio, gain: 0 };
    channels.set(wanted, channel);
  }
  if (channel.audio.paused) channel.audio.play().then(startFade, () => undefined);
}

function setMusic(track: MusicTrack | null, level: number) {
  wanted = track;
  // The ear hears loudness roughly squared; this makes the low end of the slider usable.
  volume = (level / 100) ** 2;
  channels.forEach((channel) => {
    channel.audio.volume = channel.gain * volume;
  });
  resume();
  startFade();
}

function pauseAll() {
  channels.forEach((channel) => channel.audio.pause());
}

/** Plays the piece that fits the phase, if the player turned music on. Silent while the tab is in the background. */
export function GameMusic({ phase }: { phase: LobbyPhase }) {
  const { enabled, volume: level } = useMusicSettings();
  const track = enabled ? getMusicTrack(phase) : null;

  useEffect(() => setMusic(track, level), [track, level]);

  useEffect(() => {
    const onVisibility = () => (document.hidden ? pauseAll() : resume());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      wanted = null;
      pauseAll();
    };
  }, []);

  return null;
}

export function MusicControls() {
  const settings = useMusicSettings();
  return (
    <div className="px-3 py-2">
      <button
        aria-checked={settings.enabled}
        className="flex min-h-11 w-full items-center gap-2 text-left text-sm"
        onClick={() => writeSettings({ ...settings, enabled: !settings.enabled })}
        role="switch"
        type="button"
      >
        <Music className="h-4 w-4 text-[var(--sc-muted)]" aria-hidden />
        <span className="flex-1">Musik</span>
        <span className={settings.enabled ? "font-semibold text-[var(--sc-lime)]" : "text-[var(--sc-muted)]"}>{settings.enabled ? "An" : "Aus"}</span>
      </button>
      {settings.enabled ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <span className="text-[var(--sc-muted)]">Lautstärke</span>
          <input
            className="min-w-0 flex-1 accent-[var(--sc-lime)]"
            max={100}
            min={0}
            onChange={(event) => writeSettings({ ...settings, volume: Number(event.target.value) })}
            step={5}
            type="range"
            value={settings.volume}
          />
        </label>
      ) : null}
      <p className="text-xs text-[var(--sc-muted)]">Musik mit KI erzeugt (Google Lyria).</p>
    </div>
  );
}
