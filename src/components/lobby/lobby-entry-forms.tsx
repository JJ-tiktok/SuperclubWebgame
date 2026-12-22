"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Check, LogIn, Plus, Star } from "lucide-react";
import { createGameAction, joinGameAction } from "@/app/lobby/actions";
import { ClubBadge } from "@/components/game/club-badge";
import { ClubPicker, describeClubChoice, useClubChoice } from "@/components/lobby/club-picker";
import { GameLengthFields } from "@/components/lobby/game-length-fields";
import { FIELD_CLASS, MoneyField, SwitchField, choiceClass } from "@/components/lobby/setting-fields";
import { Button } from "@/components/ui/button";
import { CPU_TIER_LABEL, getMinCpuTeamsForLobby, type CpuTeamCatalogRow } from "@/lib/lobby/cpu-teams";
import { getDefaultGameLength } from "@/lib/lobby/game-length";
import { formatGroupedNumber } from "@/lib/lobby/grouped-number";
import { MIN_STARTING_MONEY, normalizeRoomCode } from "@/lib/lobby/rules";
import { RULESETS, type Ruleset } from "@/lib/lobby/ruleset";
import type { ActionResult, CpuStrengthTier } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

type DefaultSettings = {
  starting_money: number;
  max_draft_stars: number;
  continental_cup_enabled?: boolean;
  sponsoring_enabled?: boolean;
  archetypes_enabled?: boolean;
  season_cap?: number;
};

const INITIAL_STATE: ActionResult = { ok: false, error: "" };
const TABS = [
  { id: "create", label: "Neue Runde", icon: Plus },
  { id: "join", label: "Runde beitreten", icon: LogIn },
] as const;

export function LobbyEntryForms({
  cpuTeams,
  defaultSettings,
  inviteCode,
}: {
  cpuTeams: CpuTeamCatalogRow[];
  defaultSettings: DefaultSettings;
  /** From an invitation link; opens the join form with the code filled in. */
  inviteCode?: string;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(inviteCode ? "join" : "create");

  return (
    <section aria-label="Runde erstellen oder beitreten">
      <div className="mx-auto grid max-w-md grid-cols-2 gap-1 rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)] p-1">
        {TABS.map(({ icon: Icon, id, label }) => (
          <button
            aria-pressed={tab === id}
            className={cn(
              "flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold transition",
              tab === id ? "bg-[var(--sc-lime)] text-[var(--sc-lime-ink)]" : "text-[var(--sc-muted)] hover:bg-white/5 hover:text-[var(--sc-text)]",
            )}
            key={id}
            onClick={() => setTab(id)}
            type="button"
          >
            <Icon aria-hidden className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
      {/* Both stay mounted, so switching does not lose what was entered. */}
      <div className="mt-5" hidden={tab !== "create"}>
        <CreateGameForm cpuTeams={cpuTeams} defaultSettings={defaultSettings} />
      </div>
      <div className="mt-5" hidden={tab !== "join"}>
        <JoinGameForm inviteCode={inviteCode} />
      </div>
    </section>
  );
}

function CreateGameForm({ cpuTeams, defaultSettings }: { cpuTeams: CpuTeamCatalogRow[]; defaultSettings: DefaultSettings }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(createGameAction, INITIAL_STATE);
  const [ruleset, setRuleset] = useState<Ruleset>("classic");
  const [club, setClub] = useClubChoice();
  const defaultLength = getDefaultGameLength(ruleset);
  const [length, setLength] = useState({ target: String(defaultLength.prestigeTarget), cap: String(defaultLength.seasonCap) as string | null });
  const [money, setMoney] = useState<number | null>(defaultSettings.starting_money);
  const [draftStars, setDraftStars] = useState(defaultSettings.max_draft_stars);
  const [cup, setCup] = useState(defaultSettings.continental_cup_enabled ?? true);
  const [sponsoring, setSponsoring] = useState(defaultSettings.sponsoring_enabled ?? true);
  const [archetypes, setArchetypes] = useState(defaultSettings.archetypes_enabled ?? true);
  const [doubleRound, setDoubleRound] = useState(false);
  const [cpuIds, setCpuIds] = useState<string[]>(() => cpuTeams.map((team) => team.id));
  const minCpu = getMinCpuTeamsForLobby(null);
  const ownClub = describeClubChoice(club);

  function chooseRuleset(next: Ruleset) {
    if (next === ruleset) return;
    const preset = getDefaultGameLength(next);
    setRuleset(next);
    setLength({ target: String(preset.prestigeTarget), cap: String(preset.seasonCap) });
  }

  return (
    <form action={action} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <Step hint="Gilt für die ganze Runde. Bestehende Spielstände behalten ihre Regeln." number={1} title="Spielregeln">
          <input name="ruleset" type="hidden" value={ruleset} />
          <div className="grid gap-3 sm:grid-cols-2">
            {RULESETS.map((option) => {
              const active = option.id === ruleset;
              return (
                <button aria-pressed={active} className={cn(choiceClass(active), "flex flex-col p-4")} key={option.id} onClick={() => chooseRuleset(option.id)} type="button">
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="text-lg font-bold tracking-tight">{option.label}</span>
                    {option.id === "superclub_2" ? (
                      <span className="rounded-full bg-[var(--sc-lime)] px-2 py-0.5 text-xs font-bold text-[var(--sc-lime-ink)]">Neu</span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 text-sm text-[var(--sc-muted)]">{option.tagline}</span>
                  <span className="mt-3 space-y-1.5 text-sm">
                    {option.highlights.map((highlight) => (
                      <span className="flex gap-2" key={highlight}>
                        <Check aria-hidden className={cn("mt-0.5 h-4 w-4 shrink-0", active ? "text-[var(--sc-lime)]" : "text-[var(--sc-line-strong)]")} />
                        {highlight}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </Step>

        <Step number={2} title="Dein Verein">
          <ClubPicker onChange={setClub} value={club} />
        </Step>

        <Step number={3} title="Spiellänge">
          <GameLengthFields
            defaultPrestigeTarget={defaultLength.prestigeTarget}
            defaultSeasonCap={defaultLength.seasonCap}
            hideLegend
            key={ruleset}
            onChange={setLength}
            ruleset={ruleset}
          />
        </Step>

        <Step number={4} title="Start und Spielumfang">
          <div className="grid gap-5 sm:grid-cols-2">
            <MoneyField label="Startgeld" minimum={MIN_STARTING_MONEY} name="starting_money" onChange={setMoney} presets={[50, 100, 150, 200]} value={money} />
            <fieldset>
              <legend className="text-sm font-semibold">Stärkster Spieler im Draft</legend>
              <input name="max_draft_stars" type="hidden" value={draftStars} />
              <div className="mt-2 grid h-12 grid-cols-6 overflow-hidden rounded-xl border border-[var(--sc-line-strong)] bg-[var(--sc-bg)]">
                {[1, 2, 3, 4, 5, 6].map((stars) => (
                  <button
                    aria-label={`Höchstens ${stars} ${stars === 1 ? "Stern" : "Sterne"}`}
                    aria-pressed={stars === draftStars}
                    className="flex items-center justify-center hover:bg-white/5"
                    key={stars}
                    onClick={() => setDraftStars(stars)}
                    type="button"
                  >
                    <Star aria-hidden className={cn("h-5 w-5", stars <= draftStars ? "fill-[var(--sc-amber)] text-[var(--sc-amber)]" : "text-[var(--sc-line-strong)]")} />
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-[var(--sc-muted)]">
                Im Draft gibt es Spieler bis {draftStars} {draftStars === 1 ? "Stern" : "Sterne"}. Stärkere kommen später über Scouting und Transfers.
              </p>
            </fieldset>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <SwitchField checked={cup} description="K.-o.-Turnier nach jeder zweiten Saison" label="Continental Cup" name="continental_cup_enabled" onChange={setCup} />
            <SwitchField checked={sponsoring} description="Verträge mit Zielen und Prämien" label="Sponsoring" name="sponsoring_enabled" onChange={setSponsoring} />
            <SwitchField checked={archetypes} description="Spielertypen beeinflussen das Angriffsdrittel" label="Archetypen" name="archetypes_enabled" onChange={setArchetypes} />
            <SwitchField checked={doubleRound} description="Jeder zweimal gegen jeden, längere Saisons" label="Hin- und Rückspiel" name="double_round_robin" onChange={setDoubleRound} />
          </div>
        </Step>

        <Step
          hint="Sie füllen die Liga auf, wenn Manager fehlen. Zuerst ausgewählte Teams kommen zuerst dran."
          number={5}
          title="CPU-Gegner"
          aside={`${cpuIds.length} von ${cpuTeams.length}`}
        >
          <input name="cpu_team_ids" type="hidden" value={JSON.stringify(cpuIds)} />
          <div className="grid gap-2 sm:grid-cols-2">
            {cpuTeams.map((team) => {
              const active = cpuIds.includes(team.id);
              return (
                <button
                  aria-pressed={active}
                  className={cn(choiceClass(active), "flex min-h-14 items-center gap-3 px-3 py-2")}
                  key={team.id}
                  onClick={() => setCpuIds((ids) => (ids.includes(team.id) ? ids.filter((id) => id !== team.id) : [...ids, team.id]))}
                  type="button"
                >
                  <ClubBadge className={active ? undefined : "opacity-50 grayscale"} clubColor={team.color} clubName={team.display_name} size="md" />
                  <span className={cn("min-w-0 flex-1 truncate text-sm font-bold", !active && "text-[var(--sc-muted)]")}>{team.display_name}</span>
                  <CpuTierLabel tier={team.strength_tier} />
                </button>
              );
            })}
          </div>
          {cpuIds.length < minCpu ? (
            <p className="mt-3 text-sm text-[var(--sc-amber)]" role="status">
              Wähle mindestens {minCpu} Mannschaften, damit die Liga auch mit einem Manager voll wird.
            </p>
          ) : null}
        </Step>
      </div>

      <aside aria-label="Deine Auswahl" className="rounded-2xl border border-[var(--sc-line-strong)] bg-[var(--sc-surface)] p-5 lg:sticky lg:top-4">
        <div className="flex items-center gap-3">
          <ClubBadge clubColor={ownClub.color} clubName={ownClub.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold tracking-tight">{ownClub.name}</p>
            <p className="text-sm text-[var(--sc-muted)]">Du bist Host dieser Runde</p>
          </div>
        </div>
        <dl className="mt-4 divide-y divide-[var(--sc-line)] border-y border-[var(--sc-line)] text-sm">
          <SummaryRow label="Regeln" value={RULESETS.find((option) => option.id === ruleset)?.label ?? ""} />
          <SummaryRow label="Prestigeziel" value={length.target || "–"} />
          <SummaryRow label="Saisons" value={length.cap === null ? "ohne Limit" : `höchstens ${length.cap || "–"}`} />
          <SummaryRow label="Startgeld" value={money === null ? "–" : `${formatGroupedNumber(money)} €`} />
          <SummaryRow label="Draft" value={`bis ${draftStars} ${draftStars === 1 ? "Stern" : "Sterne"}`} />
        </dl>
        <ActionError state={state} />
        <Button className="mt-4 w-full" disabled={pending || cpuIds.length < minCpu} size="lg" type="submit">
          {pending ? "Runde wird erstellt …" : "Runde erstellen"}
        </Button>
        <p className="mt-3 text-xs text-[var(--sc-muted)]">Danach bekommst du einen Code, mit dem deine Freunde beitreten.</p>
      </aside>
    </form>
  );
}

function JoinGameForm({ inviteCode }: { inviteCode?: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(joinGameAction, INITIAL_STATE);
  const [code, setCode] = useState(inviteCode ?? "");
  const [club, setClub] = useClubChoice();

  return (
    <form action={action} className="mx-auto max-w-2xl space-y-4">
      <Step number={1} title="Raumcode" hint="Den Code zeigt der Host im Warteraum, zum Beispiel ABC-42.">
        <label>
          <span className="sr-only">Raumcode</span>
          <input
            autoCapitalize="characters"
            autoComplete="off"
            className={cn(FIELD_CLASS, "h-16 text-center font-mono text-3xl font-bold uppercase tracking-[0.2em]")}
            name="room_code"
            onChange={(event) => setCode(normalizeRoomCode(event.target.value))}
            placeholder="ABC-42"
            required
            spellCheck={false}
            value={code}
          />
        </label>
      </Step>
      <Step number={2} title="Dein Verein">
        <ClubPicker onChange={setClub} value={club} />
      </Step>
      <ActionError state={state} />
      <Button className="w-full" disabled={pending} size="lg" type="submit">
        {pending ? "Beitritt läuft …" : "Runde beitreten"}
      </Button>
    </form>
  );
}

function Step({ aside, children, hint, number, title }: { aside?: string; children: ReactNode; hint?: string; number: number; title: string }) {
  return (
    <section className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90 p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sc-surface-2)] text-sm font-bold text-[var(--sc-lime)]">
          {number}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {hint ? <p className="mt-0.5 text-sm text-[var(--sc-muted)]">{hint}</p> : null}
        </div>
        {aside ? <span className="text-sm tabular-nums text-[var(--sc-muted)]">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-[var(--sc-muted)]">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

const TIER_STEPS: Record<CpuStrengthTier, number> = { schwach: 1, mittel: 2, stark: 3 };

function CpuTierLabel({ tier }: { tier: CpuStrengthTier }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--sc-muted)]">
      {CPU_TIER_LABEL[tier]}
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((step) => (
          <span
            className={cn("w-1 rounded-sm", step <= TIER_STEPS[tier] ? "bg-[var(--sc-amber)]" : "bg-[var(--sc-line-strong)]")}
            key={step}
            style={{ height: 4 + step * 4 }}
          />
        ))}
      </span>
    </span>
  );
}

function ActionError({ state }: { state: ActionResult }) {
  if (state.ok || !state.error) return null;
  return (
    <p className="mt-4 rounded-xl border border-[var(--sc-danger)]/50 bg-[var(--sc-danger)]/10 px-4 py-3 text-sm" role="alert">
      {state.error}
    </p>
  );
}
