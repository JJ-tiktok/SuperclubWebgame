"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ClubBadge } from "@/components/game/club-badge";
import { FIELD_CLASS, choiceClass } from "@/components/lobby/setting-fields";
import { CLUB_TEMPLATES } from "@/lib/lobby/club-templates";
import { CUSTOM_CLUB_COLOR_SWATCHES, CUSTOM_CLUB_TEMPLATE_VALUE, isHexClubColor } from "@/lib/lobby/custom-clubs";
import { cn } from "@/lib/utils";

export type ClubChoice = { templateId: string; customName: string; customColor: string };

export function useClubChoice() {
  return useState<ClubChoice>({
    templateId: CLUB_TEMPLATES[0]?.id ?? CUSTOM_CLUB_TEMPLATE_VALUE,
    customName: "",
    customColor: CUSTOM_CLUB_COLOR_SWATCHES[0],
  });
}

export function describeClubChoice(choice: ClubChoice) {
  const template = CLUB_TEMPLATES.find((entry) => entry.id === choice.templateId);
  return template
    ? { name: template.name, color: template.color }
    : { name: choice.customName.trim() || "Eigener Club", color: choice.customColor };
}

/** Ready-made club or an own one with name and colour; submits the fields the server expects. */
export function ClubPicker({ onChange, value }: { onChange: (choice: ClubChoice) => void; value: ClubChoice }) {
  const custom = value.templateId === CUSTOM_CLUB_TEMPLATE_VALUE;
  const options = [
    ...CLUB_TEMPLATES.map((template) => ({ id: template.id, name: template.name, badgeName: template.name, text: template.slogan, color: template.color })),
    {
      id: CUSTOM_CLUB_TEMPLATE_VALUE,
      name: "Eigener Club",
      badgeName: value.customName.trim() || "Eigener Club",
      text: "Name und Farbe selbst festlegen",
      color: value.customColor,
    },
  ];

  return (
    <div>
      <input name="club_template_id" type="hidden" value={value.templateId} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const active = option.id === value.templateId;
          return (
            <button
              aria-pressed={active}
              className={cn(choiceClass(active), "flex min-h-16 items-center gap-3 p-3")}
              key={option.id}
              onClick={() => onChange({ ...value, templateId: option.id })}
              type="button"
            >
              <ClubBadge clubColor={option.color} clubName={option.badgeName} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{option.name}</span>
                <span className="block truncate text-xs text-[var(--sc-muted)]">{option.text}</span>
              </span>
              {active ? <Check aria-hidden className="h-5 w-5 shrink-0 text-[var(--sc-lime)]" /> : null}
            </button>
          );
        })}
      </div>

      {custom ? (
        <div className="mt-3 grid gap-4 rounded-xl border border-[var(--sc-line)] bg-black/20 p-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Clubname
            <input
              className={cn(FIELD_CLASS, "mt-2")}
              maxLength={40}
              minLength={2}
              name="custom_club_name"
              onChange={(event) => onChange({ ...value, customName: event.target.value })}
              placeholder="z. B. Nordstadt FC"
              required
              value={value.customName}
            />
          </label>
          <div>
            <p className="text-sm font-semibold">Vereinsfarbe</p>
            <input name="custom_club_color" type="hidden" value={value.customColor} />
            <div className="mt-2 flex flex-wrap gap-1">
              {CUSTOM_CLUB_COLOR_SWATCHES.map((color) => (
                <button
                  aria-label={`Vereinsfarbe ${color}`}
                  aria-pressed={value.customColor.toUpperCase() === color}
                  className="flex h-11 w-11 items-center justify-center rounded-full"
                  key={color}
                  onClick={() => onChange({ ...value, customColor: color })}
                  type="button"
                >
                  <span
                    className={cn(
                      "h-8 w-8 rounded-full border-2",
                      value.customColor.toUpperCase() === color ? "border-[var(--sc-text)] ring-2 ring-[var(--sc-lime)]" : "border-transparent",
                    )}
                    style={{ backgroundColor: color }}
                  />
                </button>
              ))}
              <label className="relative inline-flex h-11 cursor-pointer items-center rounded-lg border border-[var(--sc-line-strong)] px-3 text-xs font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-[var(--sc-focus)] hover:bg-white/5">
                Andere …
                <input
                  aria-label="Eigene Vereinsfarbe wählen"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  onChange={(event) => onChange({ ...value, customColor: event.target.value.toUpperCase() })}
                  type="color"
                  value={isHexClubColor(value.customColor) ? value.customColor : "#2563EB"}
                />
              </label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
