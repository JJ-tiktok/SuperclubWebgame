"use client";

import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { formatMoney } from "@/components/game/lib/dashboard-helpers";
import { LobbyArt } from "@/components/game/art/game-art";
import { Button } from "@/components/ui/button";
import { getRulesetLabel } from "@/lib/lobby/ruleset";
import type { LobbyGame } from "@/lib/lobby/types";

/** Waiting room: the code to share and the rules of the round. */
export function RoomPanel({ game }: { game: LobbyGame }) {
  const [copied, setCopied] = useState<"code" | "link" | "failed" | null>(null);
  const { settings } = game;
  const facts = [
    getRulesetLabel(settings),
    `Startgeld ${formatMoney(settings.starting_money)}`,
    `Draft bis ${settings.max_draft_stars} ${settings.max_draft_stars === 1 ? "Stern" : "Sterne"}`,
    settings.season_mode === "double_round_robin" ? "Hin- und Rückspiel" : "Nur Hinspiele",
    settings.continental_cup_enabled === false ? null : "Continental Cup",
    settings.sponsoring_enabled === false ? null : "Sponsoring",
    settings.archetypes_enabled === false ? null : "Archetypen",
  ].filter((fact): fact is string => fact !== null);

  async function copy(kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(kind === "code" ? game.room_code : `${window.location.origin}/lobby?code=${game.room_code}`);
      setCopied(kind);
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied(null), 2500);
  }

  return (
    <section aria-label="Einladung" className="relative isolate overflow-hidden rounded-2xl border border-[var(--sc-line)] p-5 sm:p-6">
      <LobbyArt />
      <p className="text-sm font-semibold text-zinc-200">Lade deine Freunde ein</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-4">
        <p className="font-mono text-4xl font-bold tracking-[0.12em] sm:text-5xl">{game.room_code}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => copy("link")} type="button">
            {copied === "link" ? <Check aria-hidden className="h-4 w-4" /> : <Link2 aria-hidden className="h-4 w-4" />}
            {copied === "link" ? "Link kopiert" : "Link kopieren"}
          </Button>
          <Button className="bg-black/40" onClick={() => copy("code")} type="button" variant="outline">
            {copied === "code" ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
            {copied === "code" ? "Code kopiert" : "Code kopieren"}
          </Button>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied === "link" ? "Link kopiert" : copied === "code" ? "Code kopiert" : ""}
      </p>
      {copied === "failed" ? <p className="mt-2 text-sm text-[var(--sc-amber)]">Kopieren ging nicht. Gib den Code einfach so weiter.</p> : null}
      <ul className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
        {facts.map((fact) => (
          <li className="rounded-full border border-white/20 bg-black/45 px-3 py-1.5" key={fact}>
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}
