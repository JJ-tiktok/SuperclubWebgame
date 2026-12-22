"use client";

import { useState } from "react";
import {
  DEFAULT_GAME_LENGTH,
  MAX_PRESTIGE_TARGET,
  MAX_SEASON_CAP,
  MIN_PRESTIGE_TARGET,
  MIN_SEASON_CAP,
  getGameLengthPresets,
} from "@/lib/lobby/game-length";
import type { Ruleset } from "@/lib/lobby/ruleset";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "mt-2 h-11 w-full rounded-md border border-[var(--sc-line-strong)] bg-[var(--sc-bg)] px-3 text-zinc-50 outline-none focus:border-[var(--sc-focus)] disabled:opacity-50";

/** Prestige target and season cap; submits `prestige_target` and `season_cap` (empty = no cap) with the surrounding form. */
export function GameLengthFields({
  defaultPrestigeTarget,
  defaultSeasonCap,
  hideLegend = false,
  prestigeEnabled = true,
  ruleset,
}: {
  defaultPrestigeTarget: number;
  defaultSeasonCap: number | null;
  /** When the surrounding panel already has the title. */
  hideLegend?: boolean;
  prestigeEnabled?: boolean;
  /** Decides which presets are offered. */
  ruleset?: Ruleset;
}) {
  const [target, setTarget] = useState(String(defaultPrestigeTarget));
  const [cap, setCap] = useState(String(defaultSeasonCap ?? DEFAULT_GAME_LENGTH.seasonCap));
  const [capped, setCapped] = useState(defaultSeasonCap !== null);

  return (
    <fieldset className="space-y-3">
      <legend className={hideLegend ? "sr-only" : "text-sm font-medium text-zinc-300"}>Spiellänge</legend>
      <div className="grid grid-cols-3 gap-2">
        {getGameLengthPresets(ruleset).map((preset) => {
          const active = capped && Number(target) === preset.prestigeTarget && Number(cap) === preset.seasonCap;
          return (
            <button
              aria-pressed={active}
              className={cn(
                "min-h-11 rounded-lg border px-2 py-2 text-center text-sm font-semibold transition",
                active ? "border-zinc-100 bg-zinc-100 text-zinc-950" : "border-[var(--sc-line-strong)] text-zinc-200 hover:bg-white/5",
              )}
              key={preset.id}
              onClick={() => {
                setTarget(String(preset.prestigeTarget));
                setCap(String(preset.seasonCap));
                setCapped(true);
              }}
              type="button"
            >
              {preset.label}
              <span className={cn("block text-xs font-normal", active ? "text-zinc-700" : "text-[var(--sc-muted)]")}>
                max. {preset.seasonCap} Saisons
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-zinc-300">
          Prestigeziel
          <input
            className={INPUT_CLASS}
            inputMode="numeric"
            max={MAX_PRESTIGE_TARGET}
            min={MIN_PRESTIGE_TARGET}
            name="prestige_target"
            onChange={(event) => setTarget(event.target.value)}
            required
            type="number"
            value={target}
          />
        </label>
        <div>
          <label className="block text-sm font-medium text-zinc-300">
            Höchstens Saisons
            <input
              className={INPUT_CLASS}
              disabled={!capped}
              inputMode="numeric"
              max={MAX_SEASON_CAP}
              min={MIN_SEASON_CAP}
              onChange={(event) => setCap(event.target.value)}
              required={capped}
              type="number"
              value={capped ? cap : ""}
            />
          </label>
          <input name="season_cap" type="hidden" value={capped ? cap : ""} />
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-zinc-300">
            <input checked={!capped} className="h-4 w-4" onChange={(event) => setCapped(!event.target.checked)} type="checkbox" />
            Kein Saisonlimit
          </label>
        </div>
      </div>
      <p className="text-xs text-[var(--sc-muted)]">
        {prestigeEnabled ? `Erreicht ein Manager ${target || "das Ziel an"} Prestige, wird die nächste Saison die letzte. ` : ""}
        {capped ? `Spätestens nach Saison ${cap || "…"} wird abgerechnet.` : "Ohne Limit läuft das Spiel, bis jemand das Ziel erreicht oder der Host die letzte Saison einleitet."}
      </p>
    </fieldset>
  );
}
