"use client";

import { useState } from "react";
import { FIELD_CLASS, SwitchField, choiceClass } from "@/components/lobby/setting-fields";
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

/** Prestige target and season cap; submits `prestige_target` and `season_cap` (empty = no cap) with the surrounding form. */
export function GameLengthFields({
  defaultPrestigeTarget,
  defaultSeasonCap,
  hideLegend = false,
  onChange,
  prestigeEnabled = true,
  ruleset,
}: {
  defaultPrestigeTarget: number;
  defaultSeasonCap: number | null;
  /** When the surrounding panel already has the title. */
  hideLegend?: boolean;
  /** For a summary next to the form; cap is null without a season limit. */
  onChange?: (length: { target: string; cap: string | null }) => void;
  prestigeEnabled?: boolean;
  /** Decides which presets are offered. */
  ruleset?: Ruleset;
}) {
  const [length, setLength] = useState({
    target: String(defaultPrestigeTarget),
    cap: String(defaultSeasonCap ?? DEFAULT_GAME_LENGTH.seasonCap),
    capped: defaultSeasonCap !== null,
  });
  const { cap, capped, target } = length;

  function update(change: Partial<typeof length>) {
    const next = { ...length, ...change };
    setLength(next);
    onChange?.({ target: next.target, cap: next.capped ? next.cap : null });
  }

  return (
    <fieldset className="space-y-4">
      <legend className={hideLegend ? "sr-only" : "text-sm font-semibold"}>Spiellänge</legend>
      <div className="grid grid-cols-3 gap-2">
        {getGameLengthPresets(ruleset).map((preset) => {
          const active = capped && Number(target) === preset.prestigeTarget && Number(cap) === preset.seasonCap;
          return (
            <button
              aria-pressed={active}
              className={cn(choiceClass(active), "min-h-16 px-2 py-3 text-center sm:px-4")}
              key={preset.id}
              onClick={() => update({ target: String(preset.prestigeTarget), cap: String(preset.seasonCap), capped: true })}
              type="button"
            >
              <span className="block font-bold">{preset.label}</span>
              <span className="mt-0.5 block text-xs text-[var(--sc-muted)]">
                {preset.prestigeTarget} Prestige
                <br />
                max. {preset.seasonCap} Saisons
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-3">
        <label className="block text-sm font-semibold">
          Prestigeziel
          <input
            className={cn(FIELD_CLASS, "mt-2 tabular-nums")}
            inputMode="numeric"
            max={MAX_PRESTIGE_TARGET}
            min={MIN_PRESTIGE_TARGET}
            name="prestige_target"
            onChange={(event) => update({ target: event.target.value })}
            required
            type="number"
            value={target}
          />
        </label>
        <label className="block text-sm font-semibold">
          Höchstens Saisons
          <input
            className={cn(FIELD_CLASS, "mt-2 tabular-nums")}
            disabled={!capped}
            inputMode="numeric"
            max={MAX_SEASON_CAP}
            min={MIN_SEASON_CAP}
            onChange={(event) => update({ cap: event.target.value })}
            placeholder="ohne Limit"
            required={capped}
            type="number"
            value={capped ? cap : ""}
          />
        </label>
        <input name="season_cap" type="hidden" value={capped ? cap : ""} />
        <SwitchField checked={capped} label="Saisonlimit" onChange={(checked) => update({ capped: checked })} />
      </div>
      <p className="text-sm text-[var(--sc-muted)]">
        {prestigeEnabled ? `Erreicht ein Manager ${target || "das Ziel an"} Prestige, wird die nächste Saison die letzte. ` : ""}
        {capped ? `Spätestens nach Saison ${cap || "…"} wird abgerechnet.` : "Ohne Limit läuft das Spiel, bis jemand das Ziel erreicht oder der Host die letzte Saison einleitet."}
      </p>
    </fieldset>
  );
}
