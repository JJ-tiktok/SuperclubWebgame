"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { CircleDot, Hand } from "lucide-react";
import { submitContinentalShootoutAction } from "@/app/games/actions/continental";
import { Button } from "@/components/ui/button";
import { formatStars } from "@/components/game/lib/dashboard-helpers";
import { useRevealedSteps, type SceneSide } from "@/components/game/match-scene";
import {
  SHOOTOUT_CORNERS,
  SHOOTOUT_KICKS,
  type ShootoutCorner,
  type ShootoutKick,
  type ShootoutResult,
  type ShootoutTeam,
} from "@/lib/lobby/shootout";
import { cn } from "@/lib/utils";

const CORNER_LABEL = Object.fromEntries(SHOOTOUT_CORNERS.map((corner) => [corner.id, corner.label])) as Record<ShootoutCorner, string>;
const ROUNDS = Array.from({ length: SHOOTOUT_KICKS }, (_, index) => index);

function KickDot({ kick }: { kick: ShootoutKick | undefined }) {
  return (
    <span
      className={cn(
        "grid h-7 w-7 place-items-center rounded-full border text-sm font-black",
        !kick && "border-dashed border-[var(--sc-line-strong)]",
        kick?.goal && "border-transparent bg-[var(--sc-lime)] text-zinc-950 motion-safe:animate-[sc-die_.45s_ease-out]",
        kick && !kick.goal && "border-[var(--sc-danger)] text-[var(--sc-danger)] motion-safe:animate-[sc-die_.45s_ease-out]",
      )}
    >
      {kick ? (kick.goal ? "✓" : "✕") : ""}
      {kick ? <span className="sr-only">{kick.goal ? "Tor" : "gehalten"}</span> : null}
    </span>
  );
}

/** The goal seen from the shooter: where the ball went and where the keeper dived. */
function Goal({ kick }: { kick: ShootoutKick }) {
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-t-lg border-4 border-b-0 border-zinc-200 bg-[repeating-linear-gradient(0deg,transparent_0_11px,rgba(255,255,255,.08)_11px_12px),repeating-linear-gradient(90deg,transparent_0_11px,rgba(255,255,255,.08)_11px_12px)]">
      {SHOOTOUT_CORNERS.map(({ id, label }) => (
        <div className="flex h-24 flex-col items-center justify-end gap-1 pb-2 text-xs text-[var(--sc-muted)]" key={id}>
          <span className="flex h-12 items-center gap-1">
            {kick.dive === id ? <Hand aria-label="Torwart" className="h-9 w-9 text-[var(--sc-amber)]" /> : null}
            {kick.shot === id ? (
              <CircleDot aria-label="Ball" className={cn("h-7 w-7", kick.goal ? "text-[var(--sc-lime)]" : "text-[var(--sc-danger)]")} />
            ) : null}
          </span>
          {label}
        </div>
      ))}
    </div>
  );
}

/** A played shootout, kick by kick. */
export function ShootoutScene({
  away,
  fixtureId,
  home,
  result,
}: {
  away: SceneSide;
  fixtureId: string;
  home: SceneSide;
  result: ShootoutResult;
}) {
  const { revealed, showAll } = useRevealedSteps(`shootout:${fixtureId}`, result.kicks.length, true);
  const visible = result.kicks.slice(0, revealed);
  const finished = revealed >= result.kicks.length;
  const last = visible.at(-1);
  const goals = (side: "home" | "away") =>
    finished ? result[`${side}_goals`] : visible.filter((kick) => kick.side === side && kick.goal).length;
  const rounds = Math.max(SHOOTOUT_KICKS, ...visible.map((kick) => kick.round));
  const winner = result.winner === "home" ? home : away;
  const ownPlays = home.own || away.own;

  const row = (side: "home" | "away", team: SceneSide) => (
    <div className="flex items-center justify-between gap-3">
      <span className="min-w-0 flex-1 truncate text-sm font-bold">{team.name}</span>
      <span className="flex max-w-[60%] flex-wrap justify-end gap-1.5">
        {Array.from({ length: rounds }, (_, index) => (
          <KickDot key={index} kick={visible.find((kick) => kick.side === side && kick.round === index + 1)} />
        ))}
      </span>
    </div>
  );

  return (
    <section aria-label="Elfmeterschießen" className="mt-3 rounded-xl border border-[var(--sc-line)] bg-[linear-gradient(180deg,#0f2a20,#0a1713)] p-3 sm:p-5">
      <div className="text-center" role="status">
        <p className="text-sm font-semibold text-[var(--sc-muted)]">Elfmeterschießen</p>
        <p className="sc-num mt-1 text-4xl font-black">
          {goals("home")} : {goals("away")}
        </p>
        {finished ? (
          <p className={cn("mt-1 text-lg font-bold", winner.own ? "text-[var(--sc-lime)]" : ownPlays ? "text-[var(--sc-danger)]" : "text-zinc-100")}>
            {winner.own ? "Du bist weiter!" : `${winner.name} ist weiter`}
          </p>
        ) : null}
      </div>

      <div className="mt-4 space-y-2">
        {row("home", home)}
        {row("away", away)}
      </div>

      {last ? (
        <div className="mx-auto mt-4 max-w-md">
          <Goal kick={last} />
          <p className="mt-2 text-center text-sm">
            <span className="font-bold">{last.shooter.name}</span> schießt: {CORNER_LABEL[last.shot]}. {last.keeper.name}: {CORNER_LABEL[last.dive]}.{" "}
            <span className={cn("font-bold", last.goal ? "text-[var(--sc-lime)]" : "text-[var(--sc-danger)]")}>{last.goal ? "Tor!" : "Gehalten!"}</span>
          </p>
          <p className="sc-num min-h-5 text-center text-sm text-[var(--sc-muted)]">
            {last.duel
              ? `Duell: ${formatStars(last.shooter.stars)} + ${last.duel.shooter_die} gegen ${formatStars(last.keeper.stars)} + ${last.duel.keeper_die}`
              : "Falsche Ecke"}
          </p>
        </div>
      ) : null}

      {!finished ? (
        <button className="mt-3 min-h-11 w-full rounded-lg text-sm font-semibold text-[var(--sc-muted)] hover:bg-white/5" onClick={showAll} type="button">
          Sofort alles zeigen
        </button>
      ) : null}
    </section>
  );
}

function CornerRow({
  label,
  name,
  onChange,
  stars,
  value,
}: {
  label: string;
  name: "shot" | "dive";
  onChange: (corner: ShootoutCorner) => void;
  stars: number;
  value: ShootoutCorner | null;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2" role="group" aria-label={label}>
      <span className="min-w-0 text-sm leading-tight">
        <span className="block truncate">{label}</span>
        <span className="sc-num text-xs text-[var(--sc-muted)]">{formatStars(stars)} ★</span>
      </span>
      <span className="flex gap-1">
        {SHOOTOUT_CORNERS.map((corner) => (
          <button
            aria-pressed={value === corner.id}
            className={cn(
              "min-h-11 min-w-14 rounded-lg border px-2 text-sm font-semibold",
              value === corner.id
                ? "border-transparent bg-[var(--sc-lime)] text-zinc-950"
                : "border-[var(--sc-line-strong)] text-zinc-200 hover:bg-white/5",
            )}
            key={corner.id}
            onClick={() => onChange(corner.id)}
            type="button"
          >
            {corner.label}
          </button>
        ))}
      </span>
      <input name={name} type="hidden" value={value ?? ""} />
    </div>
  );
}

function SubmitCorners({ missing }: { missing: number }) {
  const { pending } = useFormStatus();
  return (
    <Button className="w-full" disabled={missing > 0 || pending} type="submit" variant="primary">
      {missing > 0 ? `Noch ${missing} ${missing === 1 ? "Ecke" : "Ecken"} wählen` : pending ? "Wird gesendet …" : "Elfmeterschießen starten"}
    </Button>
  );
}

const emptyCorners = (): Array<ShootoutCorner | null> => ROUNDS.map(() => null);

/** Secret choice of the five shots and the five corners for the own keeper. */
export function ShootoutPicker({
  fixtureId,
  gameId,
  opponent,
  opponentName,
  own,
  roomCode,
}: {
  fixtureId: string;
  gameId: string;
  opponent: ShootoutTeam;
  opponentName: string;
  own: ShootoutTeam;
  roomCode: string;
}) {
  const [shots, setShots] = useState(emptyCorners);
  const [dives, setDives] = useState(emptyCorners);
  const missing = [...shots, ...dives].filter((corner) => corner === null).length;
  const change = (set: typeof setShots, index: number) => (corner: ShootoutCorner) =>
    set((current) => current.map((entry, position) => (position === index ? corner : entry)));
  const shooterOf = (team: ShootoutTeam, index: number) => team.shooters[index % team.shooters.length];

  return (
    <form action={submitContinentalShootoutAction} className="mt-3 rounded-xl border border-[var(--sc-line-strong)] bg-[linear-gradient(180deg,#0f2a20,#0a1713)] p-3 sm:p-5">
      <input name="game_id" type="hidden" value={gameId} />
      <input name="room_code" type="hidden" value={roomCode} />
      <input name="fixture_id" type="hidden" value={fixtureId} />
      <h4 className="text-lg font-bold">Elfmeterschießen</h4>
      <p className="mt-1 text-sm text-[var(--sc-muted)]">
        Wähle verdeckt deine Ecken, immer aus Sicht des Schützen. Falsche Torwartecke = Tor. Richtige Ecke = Sterne plus Würfel gegeneinander, bei Gleichstand hält der Torwart.
      </p>
      <div className="mt-4 grid gap-5 2xl:grid-cols-2">
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 font-semibold">Deine Schüsse</legend>
          <p className="text-sm text-[var(--sc-muted)]">
            Im Tor: {opponent.keeper.name} ({formatStars(opponent.keeper.stars)} ★)
          </p>
          {ROUNDS.map((index) => {
            const shooter = shooterOf(own, index);
            return <CornerRow key={index} label={`${index + 1}. ${shooter.name}`} stars={shooter.stars} name="shot" onChange={change(setShots, index)} value={shots[index]} />;
          })}
        </fieldset>
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 font-semibold">Dein Torwart springt</legend>
          <p className="text-sm text-[var(--sc-muted)]">
            {own.keeper.name} ({formatStars(own.keeper.stars)} ★) gegen {opponentName}
          </p>
          {ROUNDS.map((index) => {
            const shooter = shooterOf(opponent, index);
            return <CornerRow key={index} label={`${index + 1}. ${shooter.name}`} stars={shooter.stars} name="dive" onChange={change(setDives, index)} value={dives[index]} />;
          })}
        </fieldset>
      </div>
      <div className="mt-4">
        <SubmitCorners missing={missing} />
      </div>
    </form>
  );
}
