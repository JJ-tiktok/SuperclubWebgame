"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { formatGroupedNumber, getGroupedCaret, parseGroupedNumber } from "@/lib/lobby/grouped-number";

export const FIELD_CLASS =
  "h-12 w-full rounded-xl border border-[var(--sc-line-strong)] bg-[var(--sc-bg)] px-4 text-base text-[var(--sc-text)] outline-none transition placeholder:text-zinc-500 focus:border-[var(--sc-lime)] disabled:opacity-50";

/** Shared look of everything that can be picked from a set. */
export function choiceClass(active: boolean) {
  return cn(
    "rounded-xl border text-left transition focus-visible:outline-offset-2",
    active
      ? "border-[var(--sc-lime)] bg-[var(--sc-lime)]/10 shadow-[inset_0_0_0_1px_var(--sc-lime)]"
      : "border-[var(--sc-line)] bg-black/20 hover:border-[var(--sc-line-strong)] hover:bg-white/5",
  );
}

/** On/off with a visible switch; submits "1" or "0". */
export function SwitchField({
  checked,
  description,
  label,
  name,
  onChange,
}: {
  checked: boolean;
  description?: string;
  label: string;
  name?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <>
      {name ? <input name={name} type="hidden" value={checked ? "1" : "0"} /> : null}
      <button
        aria-checked={checked}
        className="flex min-h-14 w-full items-center justify-between gap-4 rounded-xl border border-[var(--sc-line)] bg-black/20 px-4 py-3 text-left transition hover:border-[var(--sc-line-strong)] hover:bg-white/5"
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{label}</span>
          {description ? <span className="mt-0.5 block text-xs text-[var(--sc-muted)]">{description}</span> : null}
        </span>
        <span
          aria-hidden
          className={cn("relative h-7 w-12 shrink-0 rounded-full transition", checked ? "bg-[var(--sc-lime)]" : "bg-[var(--sc-line-strong)]")}
        >
          <span
            className={cn(
              "absolute left-1 top-1 h-5 w-5 rounded-full shadow transition-transform",
              checked ? "translate-x-5 bg-[var(--sc-lime-ink)]" : "bg-[var(--sc-text)]",
            )}
          />
        </span>
      </button>
    </>
  );
}

const MILLION = 1_000_000;

/** Amount in euros, grouped while typing ("100.000.000 €"), with quick picks. */
export function MoneyField({
  label,
  minimum,
  name,
  onChange,
  presets,
  value,
}: {
  label: string;
  /** Smaller amounts are raised when leaving the field, like the server does. */
  minimum: number;
  name: string;
  onChange: (value: number | null) => void;
  /** In millions. */
  presets: number[];
  value: number | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <label className="block text-sm font-semibold">
        {label}
        <span className="relative mt-2 block">
          <input
            className={cn(FIELD_CLASS, "pr-10 text-lg font-bold tabular-nums")}
            inputMode="numeric"
            onBlur={() => {
              if (value !== null && value < minimum) onChange(minimum);
            }}
            onChange={(event) => {
              const digitsBefore = event.target.value.slice(0, event.target.selectionStart ?? 0).replace(/\D/g, "").length;
              const next = parseGroupedNumber(event.target.value);
              onChange(next);
              requestAnimationFrame(() => {
                const caret = getGroupedCaret(formatGroupedNumber(next), digitsBefore);
                inputRef.current?.setSelectionRange(caret, caret);
              });
            }}
            ref={inputRef}
            required
            type="text"
            value={formatGroupedNumber(value)}
          />
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-lg font-bold text-[var(--sc-muted)]">
            €
          </span>
        </span>
      </label>
      <input name={name} type="hidden" value={value ?? ""} />
      <div className="mt-2 grid grid-cols-4 gap-2">
        {presets.map((preset) => (
          <button
            aria-pressed={value === preset * MILLION}
            className={cn(choiceClass(value === preset * MILLION), "min-h-11 px-1 text-center text-sm font-semibold tabular-nums")}
            key={preset}
            onClick={() => onChange(preset * MILLION)}
            type="button"
          >
            {preset} Mio.
          </button>
        ))}
      </div>
    </div>
  );
}
