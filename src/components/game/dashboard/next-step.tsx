"use client";

import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Clock, Crown } from "lucide-react";
import { MoodBackdrop, type Mood } from "@/components/game/art/game-art";
import { ClubBadge } from "@/components/game/club-badge";
import { TaskAction, TaskGroups, taskHref } from "@/components/game/tasks/task-ui";
import type { ManagerTasks } from "@/lib/lobby/manager-tasks";
import type { LobbyClub, LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

function heroTag(tasks: ManagerTasks) {
  if (tasks.state === "loading") return "Spielstand wird geladen";
  if (tasks.state === "spectator") return "Zuschauer";
  if (tasks.state === "finished") return "Spiel beendet";
  const primary = tasks.primary;
  if (!primary) return "Keine Aufgabe offen";
  if (primary.group === "waiting") return "Warten";
  if (primary.host) return "Spielleitung";
  return tasks.openCount > 1 ? `Du bist dran · ${tasks.openCount} offen` : "Du bist dran";
}

/** The picture behind the next step follows the phase of the game. */
function heroMood(phase: LobbySnapshot["game"]["phase"]): Mood {
  if (phase === "lobby") return "lobby";
  if (phase === "draft") return "draft";
  if (phase === "deadline_day") return "deadline-day";
  if (phase === "champions_league") return "cup";
  if (phase === "season_end" || phase === "completed") return "season-end";
  return phase === "season" || phase === "prematch" || phase === "match" ? "matchday" : "offseason";
}

/** The own next step with exactly one primary action, or the reason we wait. */
export function NextStepHero({
  ownClub,
  snapshot,
  tasks,
}: {
  ownClub: LobbyClub | undefined;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
}) {
  const primary = tasks.primary;
  const next = snapshot.own_fixture?.next ?? null;
  // The pairing only helps when the step is about this match.
  const matchStep = !primary || primary.view === "matchday" || primary.view === "lineup";
  const showFixture = Boolean(next && ownClub && matchStep && ["season", "prematch", "match"].includes(snapshot.game.phase));
  const opponentClub = next?.opponent_club_id ? snapshot.clubs.find((club) => club.id === next.opponent_club_id) : undefined;
  const rest = tasks.tasks.filter((task) => task.id !== primary?.id);
  const optionalCount = rest.filter((task) => task.group === "optional").length;
  const waiting = !primary || primary.group !== "now";
  // Before finishing a phase, show what is still possible (training, scouting …) up front.
  const optionalTasks = rest.filter((task) => task.group === "optional");
  const showChecklist = primary?.kind === "phase_done" && primary.group === "now" && optionalTasks.length > 0;

  return (
    <section
      aria-live="polite"
      className="relative isolate flex flex-col justify-end overflow-hidden rounded-2xl border border-[#416858] bg-[var(--sc-surface)] p-5 shadow-xl shadow-black/40 sm:min-h-[340px] sm:p-7"
      id="naechster-schritt"
    >
      <MoodBackdrop mood={heroMood(snapshot.game.phase)} preload />
      <p className={cn("text-xs font-bold uppercase tracking-[0.1em]", waiting ? "text-[var(--sc-muted)]" : "text-[var(--sc-lime)]")}>
        {heroTag(tasks)}
      </p>
      <h2 className="mt-1.5 max-w-xl text-[28px] font-extrabold leading-[1.08] tracking-tight text-[var(--sc-text)] sm:text-[42px]">
        {tasks.state === "loading" ? "Einen Moment …" : primary?.title ?? (tasks.state === "spectator" ? "Du siehst bei diesem Spiel zu." : "Alles erledigt")}
      </h2>
      <p className="mt-3 max-w-lg text-[15px] text-zinc-200 sm:text-lg">
        {tasks.state === "loading"
          ? "Die Daten für deine nächste Aufgabe werden geladen."
          : primary?.reason ?? (tasks.progress || "Für dich ist gerade nichts zu tun.")}
      </p>

      {showFixture && next && ownClub ? (
        <div className="my-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-y border-white/15 py-4 text-center">
          <div className="flex min-w-0 flex-col items-center gap-2">
            <ClubBadge className="h-14 w-14 sm:h-16 sm:w-16" clubColor={ownClub.club_color} clubName={ownClub.club_name} size="lg" />
            <span className="max-w-full break-words text-sm font-bold sm:text-base">{ownClub.club_name}</span>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold tabular-nums sm:text-2xl">
              {next.match_state === "in_progress" ? `${next.own_third_points ?? 0} : ${next.opponent_third_points ?? 0}` : "vs."}
            </p>
            <p className="text-xs text-[var(--sc-muted)]">
              {next.side === "home" ? "Heim" : "Auswärts"} · ST {next.matchday}
            </p>
          </div>
          <div className="flex min-w-0 flex-col items-center gap-2">
            <ClubBadge className="h-14 w-14 sm:h-16 sm:w-16" clubColor={opponentClub?.club_color} clubName={next.opponent_name} size="lg" />
            <span className="max-w-full break-words text-sm font-bold sm:text-base">{next.opponent_name}</span>
          </div>
        </div>
      ) : null}

      {showChecklist ? (
        <div className="mt-5 rounded-xl border border-[var(--sc-line)] bg-black/20 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--sc-amber)]">Noch möglich, bevor du abschließt</p>
          <ul className="mt-2 divide-y divide-white/10">
            {optionalTasks.map((task) => (
              <li key={task.id}>
                <Link
                  className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:text-[var(--sc-lime)]"
                  href={taskHref(snapshot.game.room_code, task)}
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-zinc-50">{task.title}</span>
                    <span className="block text-xs text-[var(--sc-muted)]">{task.reason}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--sc-muted)]" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[var(--sc-muted)]">Alles freiwillig. Sobald die Spielleitung die nächste Phase startet, geht das nicht mehr.</p>
        </div>
      ) : null}

      {primary && primary.group === "now" ? (
        <div className={cn(showFixture ? "" : "mt-5", "max-w-md")}>
          <TaskAction className="[&_button]:h-12 [&_button]:text-base" snapshot={snapshot} task={primary} />
        </div>
      ) : primary ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--sc-muted)]">
          <Clock className="h-4 w-4" aria-hidden />
          Dein nächster Schritt erscheint hier automatisch.
        </p>
      ) : null}

      {rest.length > 0 && !(showChecklist && rest.length === optionalTasks.length) ? (
        <details className="group mt-5 rounded-xl border border-white/15 bg-[#07120e]/80">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span>
              Alle Aufgaben ({rest.length})
              {optionalCount > 0 ? <span className="ml-2 font-normal text-[var(--sc-muted)]">· {optionalCount} optional</span> : null}
            </span>
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="px-4 pb-4">
            <TaskGroups skipId={primary?.id} snapshot={snapshot} tasks={tasks} />
          </div>
        </details>
      ) : null}
    </section>
  );
}

/** Who is done, who we wait for. Lobby uses readiness, later phases phase_done. */
export function RoundPanel({ currentUserId, snapshot, tasks }: { currentUserId: string; snapshot: LobbySnapshot; tasks: ManagerTasks }) {
  const lobby = snapshot.game.phase === "lobby";
  const doneByUser = new Map(snapshot.members.map((member) => [member.clerk_user_id, member.phase_done]));
  const turnClubId = snapshot.game.current_turn_club_id ?? snapshot.deadline?.active_auction?.current_bid_club_id ?? null;

  return (
    <aside aria-label="Deine Runde" className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90 p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight">Deine Runde</h2>
        <span className="text-sm tabular-nums text-[var(--sc-muted)]">{tasks.progress}</span>
      </div>
      <ul className="mt-2">
        {snapshot.clubs.map((club) => {
          const done = lobby ? club.is_ready : Boolean(doneByUser.get(club.clerk_user_id));
          const own = club.clerk_user_id === currentUserId;
          const host = club.clerk_user_id === snapshot.game.host_clerk_user_id;
          const onTurn = turnClubId === club.id;
          return (
            <li className="flex items-center gap-3 border-t border-[var(--sc-line)] py-3 first:border-t-0" key={club.id}>
              <ClubBadge clubColor={club.club_color} clubName={club.club_name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-semibold">
                  <span className="truncate">{club.club_name}</span>
                  {host ? <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--sc-amber)]" aria-label="Host" /> : null}
                </p>
                <p className="truncate text-xs text-[var(--sc-muted)]">{own ? "Du" : club.manager_name}</p>
              </div>
              {onTurn ? (
                <span className="rounded-full bg-[var(--sc-amber)]/15 px-2 py-0.5 text-xs font-semibold text-[var(--sc-amber)]">am Zug</span>
              ) : done ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sc-lime)]">
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  {lobby ? "bereit" : "fertig"}
                </span>
              ) : (
                <span className="text-xs text-[var(--sc-muted)]">{lobby ? "noch nicht bereit" : "arbeitet noch"}</span>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/** Last own result from the light fixture digest. */
export function LastResultCard({ snapshot }: { snapshot: LobbySnapshot }) {
  const last = snapshot.own_fixture?.last;
  if (!last) return null;
  const own = last.own_score ?? 0;
  const other = last.opponent_score ?? 0;
  const outcome = own > other ? "Sieg" : own < other ? "Niederlage" : "Unentschieden";
  return (
    <section className="rounded-2xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/90 p-4 sm:p-5">
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--sc-muted)]">Letztes Spiel · Spieltag {last.matchday}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-semibold">
          {last.side === "home" ? "gegen" : "bei"} {last.opponent_name}
        </p>
        <p
          className={cn(
            "text-2xl font-bold tabular-nums",
            own > other ? "text-[var(--sc-lime)]" : own < other ? "text-[var(--sc-danger)]" : "text-[var(--sc-text)]",
          )}
        >
          {own}:{other}
        </p>
      </div>
      <p className="mt-1 text-sm text-[var(--sc-muted)]">
        {outcome} · Drittel {last.own_third_points ?? 0}:{last.opponent_third_points ?? 0}
      </p>
    </section>
  );
}
