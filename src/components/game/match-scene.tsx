"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Dices, Swords } from "lucide-react";
import { ClubBadge } from "@/components/game/club-badge";
import { formatStars } from "@/components/game/lib/dashboard-helpers";
import type { FixtureLineupLike } from "@/components/game/shared/fixture-side-card";
import type { FixtureThird } from "@/components/game/shared/match-result-detail";
import { getTeamTalkLabel } from "@/lib/lobby/superclub2";
import { cn } from "@/lib/utils";

type Zone = "ATT" | "MID" | "DEF";
export type SceneSide = {
  name: string;
  color: string | null;
  own: boolean;
  /** Strength of a CPU team in words; null for managers. */
  cpuLabel: string | null;
  /** Zone strength incl. known boosts; null while it is hidden. */
  powers: Record<Zone, number> | null;
};

/** What the scene needs of a league or cup match. */
export type SceneFixture = {
  id: string;
  status: string;
  home_score?: number | null;
  away_score?: number | null;
  home_third_points?: number | null;
  away_third_points?: number | null;
  home_talk?: string | null;
  away_talk?: string | null;
};

/** Adds announced zone boosts to a lineup's strength. */
export function toScenePowers(lineup: FixtureLineupLike, boosts?: Partial<Record<Zone, number>>): Record<Zone, number> | null {
  if (!lineup) return null;
  return {
    ATT: Number(lineup.att_stars) + (boosts?.ATT ?? 0),
    MID: Number(lineup.mid_stars) + (boosts?.MID ?? 0),
    DEF: Number(lineup.def_stars) + (boosts?.DEF ?? 0),
  };
}

const ZONE_SHORT: Record<Zone, string> = { ATT: "ANG", MID: "MF", DEF: "ABW" };
const DUELS: Array<{ title: string; home: Zone; away: Zone }> = [
  { title: "Mittelfeld", home: "MID", away: "MID" },
  { title: "Angriff Heim", home: "ATT", away: "DEF" },
  { title: "Angriff Gast", home: "DEF", away: "ATT" },
];

const THIRD_TITLES: Record<FixtureThird["label"], string> = { home_attack: "Angriff Heim", midfield: "Mittelfeld", away_attack: "Angriff Gast" };

const revealListeners = new Set<() => void>();
function subscribeReveal(listener: () => void) {
  revealListeners.add(listener);
  return () => void revealListeners.delete(listener);
}

/**
 * How many steps (thirds, penalties) this browser tab has already shown. New
 * ones appear one after the other; what was seen stays visible after a reload.
 */
export function useRevealedSteps(key: string, total: number, animate: boolean) {
  const read = () => {
    try {
      return Number(window.sessionStorage.getItem(key) ?? 0);
    } catch {
      return total;
    }
  };
  const seen = useSyncExternalStore(subscribeReveal, read, () => 0);
  const revealed = animate ? Math.min(seen, total) : total;
  const show = (count: number) => {
    try {
      window.sessionStorage.setItem(key, String(count));
    } catch {
      // ignore storage errors
    }
    revealListeners.forEach((listener) => listener());
  };

  useEffect(() => {
    if (!animate || revealed >= total) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => show(reduced ? total : revealed + 1), reduced ? 0 : 1300);
    return () => window.clearTimeout(timer);
    // `show` only depends on the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, key, revealed, total]);

  return { revealed, showAll: () => show(total) };
}

export const getThirdsKey = (fixtureId: string) => `match-scene:${fixtureId}`;

function countThirds(thirds: FixtureThird[], side: "home" | "away") {
  const other = side === "home" ? "away" : "home";
  return thirds.reduce((sum, third) => sum + (third[side].total > third[other].total ? 1 : third[side].total === third[other].total ? 0.5 : 0), 0);
}

function Die({ value }: { value: number }) {
  return (
    <span className="sc-num grid h-8 w-8 place-items-center rounded-lg bg-[#f4f8f5] text-lg font-black text-[#12211d] shadow-md shadow-black/40 motion-safe:animate-[sc-die_.45s_ease-out]">
      {value}
    </span>
  );
}

function ThirdTile({ index, third }: { index: number; third: FixtureThird | null }) {
  if (!third) {
    return (
      <li className="grid min-h-36 place-items-center rounded-xl border border-dashed border-[var(--sc-line-strong)] text-center text-sm text-[var(--sc-muted)]">
        <span>
          <Dices className="mx-auto mb-1 h-6 w-6 opacity-60" aria-hidden />
          {index}. Drittel
        </span>
      </li>
    );
  }
  const diff = third.home.total - third.away.total;
  const row = (side: "home" | "away") => {
    const value = third[side];
    const wins = side === "home" ? diff > 0 : diff < 0;
    return (
      <div className={cn("flex items-center justify-between gap-2 rounded-lg px-2 py-1.5", wins ? "bg-[var(--sc-lime)]/15" : "bg-white/[0.03]")}>
        <span className="text-xs leading-tight text-[var(--sc-muted)]">
          {side === "home" ? "Heim" : "Gast"}
          <span className="sc-num block whitespace-nowrap text-sm">{formatStars(value.zone_stars)} +</span>
        </span>
        <span className="flex items-center gap-1">
          {value.dice.map((die, position) => (
            <Die key={position} value={die} />
          ))}
        </span>
        <span className={cn("sc-num min-w-7 text-right text-xl font-black", wins ? "text-[var(--sc-lime)]" : "text-zinc-200")}>{formatStars(value.total)}</span>
      </div>
    );
  };
  return (
    <li className="min-h-36 rounded-xl border border-[var(--sc-line)] bg-black/25 p-2.5">
      <p className="mb-2 flex justify-between text-xs font-semibold text-[var(--sc-muted)]">
        <span>{index}. Drittel</span>
        <span>{THIRD_TITLES[third.label]}</span>
      </p>
      <div className="space-y-1.5">
        {row("home")}
        {row("away")}
      </div>
    </li>
  );
}

/** The own match as a scene: crests, scoreboard, duels and the dice, third by third. */
export function MatchScene({
  animate,
  away,
  derby,
  fixture,
  home,
  label,
  thirds,
}: {
  animate: boolean;
  away: SceneSide;
  derby: boolean;
  fixture: SceneFixture;
  home: SceneSide;
  /** Shown below the empty scoreboard: matchday or cup round. */
  label: string;
  thirds: FixtureThird[];
}) {
  const [allShown, setAllShown] = useState(false);
  const { revealed, showAll } = useRevealedSteps(getThirdsKey(fixture.id), thirds.length, animate && !allShown);
  const visible = thirds.slice(0, revealed);
  const finished = fixture.status === "completed" && revealed >= thirds.length;
  const running = revealed < thirds.length;
  const homeThirds = finished ? Number(fixture.home_third_points ?? 0) : countThirds(visible, "home");
  const awayThirds = finished ? Number(fixture.away_third_points ?? 0) : countThirds(visible, "away");
  const homePoints = Number(fixture.home_score ?? 0);
  const awayPoints = Number(fixture.away_score ?? 0);
  const ownPoints = home.own ? homePoints - awayPoints : awayPoints - homePoints;
  const verdict = ownPoints > 0 ? "Sieg!" : ownPoints < 0 ? "Niederlage" : "Unentschieden";
  const talksKnown = finished && (fixture.home_talk || fixture.away_talk);

  const crest = (side: SceneSide, place: string) => (
    <div className="flex min-w-0 flex-col items-center text-center">
      <ClubBadge clubColor={side.color} clubName={side.name} size="xl" />
      <p className="mt-2 w-full break-words text-sm font-bold leading-tight sm:text-lg">{side.name}</p>
      <p className="text-xs text-[var(--sc-muted)]">
        {place}
        {side.cpuLabel ? ` · ${side.cpuLabel}` : side.own ? " · Du" : ""}
      </p>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--sc-line)] bg-[radial-gradient(ellipse_at_50%_0%,rgba(194,245,101,0.13),transparent_60%),linear-gradient(180deg,#0f2a20,#0a1713)]">
      {derby ? (
        <p className="flex items-center justify-center gap-2 bg-[var(--sc-amber)] py-1.5 text-sm font-bold text-zinc-950">
          <Swords className="h-4 w-4" aria-hidden />
          Derby gegen deinen Rivalen: Ein Sieg bringt 2 Prestige
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 py-5 sm:gap-6 sm:px-6">
        {crest(home, "Heim")}
        <div className="text-center" role="status">
          <p className="sc-num rounded-xl border border-[var(--sc-line-strong)] bg-black/50 px-3 py-2 text-3xl font-black tracking-tight sm:px-5 sm:text-5xl">
            {thirds.length === 0 ? "– : –" : `${formatStars(homeThirds)} : ${formatStars(awayThirds)}`}
          </p>
          <p className="mt-1.5 text-xs text-[var(--sc-muted)]">
            {finished ? `Drittel · ${homePoints}:${awayPoints} Punkte` : thirds.length === 0 ? label : "gewonnene Drittel"}
          </p>
          {finished && (home.own || away.own) ? (
            <p className={cn("mt-1 text-lg font-bold", ownPoints > 0 ? "text-[var(--sc-lime)]" : ownPoints < 0 ? "text-[var(--sc-danger)]" : "text-zinc-200")}>{verdict}</p>
          ) : null}
        </div>
        {crest(away, "Gast")}
      </div>

      <div className="space-y-2 border-t border-[var(--sc-line)] bg-black/20 px-3 py-4 sm:px-6">
        {DUELS.map((duel) => {
          const left = home.powers?.[duel.home] ?? null;
          const right = away.powers?.[duel.away] ?? null;
          const share = left !== null && right !== null && left + right > 0 ? (left / (left + right)) * 100 : 50;
          return (
            <div key={duel.title}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="sc-num w-20 font-bold">
                  {left === null ? "?" : formatStars(left)} <span className="text-xs font-normal text-[var(--sc-muted)]">{ZONE_SHORT[duel.home]}</span>
                </span>
                <span className="text-xs text-[var(--sc-muted)]">{duel.title}</span>
                <span className="sc-num w-20 text-right font-bold">
                  <span className="text-xs font-normal text-[var(--sc-muted)]">{ZONE_SHORT[duel.away]}</span> {right === null ? "?" : formatStars(right)}
                </span>
              </div>
              <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-[#5a7a8f]" aria-hidden>
                <span className={cn("block bg-[var(--sc-lime)]", (left === null || right === null) && "opacity-30")} style={{ width: `${share}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {thirds.length > 0 ? (
        <div className="border-t border-[var(--sc-line)] p-3 sm:p-4">
          <ol className="grid gap-2 md:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <ThirdTile index={index + 1} key={index} third={visible[index] ?? null} />
            ))}
          </ol>
          {running ? (
            <button
              className="mt-3 min-h-11 w-full rounded-lg text-sm font-semibold text-[var(--sc-muted)] hover:bg-white/5"
              onClick={() => {
                setAllShown(true);
                showAll();
              }}
              type="button"
            >
              Sofort alles zeigen
            </button>
          ) : null}
          {talksKnown ? (
            <p className="mt-3 text-center text-sm text-[var(--sc-muted)]">
              Ansprache: <span className="font-semibold text-zinc-100">{getTeamTalkLabel(fixture.home_talk)}</span> gegen{" "}
              <span className="font-semibold text-zinc-100">{getTeamTalkLabel(fixture.away_talk)}</span>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
