"use client";

import { ArrowRight, Check, CircleDot, Clock, ListChecks, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { advancePhaseAction, setPhaseDoneAction, setReadyFromDashboardAction, startGameFromDashboardAction } from "@/app/games/actions/lobby";
import { initializeDeadlineDayAction } from "@/app/games/actions/deadline";
import { Button } from "@/components/ui/button";
import type { ManagerTask, ManagerTaskGroup, ManagerTasks } from "@/lib/lobby/manager-tasks";
import type { LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

export const OPEN_CHOICE_EVENT = "superclub:open-choice";

/** Asks the game-changer choice dialog to show this decision again (after "Später"). */
export function openChoice(choiceId: string) {
  window.dispatchEvent(new CustomEvent(OPEN_CHOICE_EVENT, { detail: choiceId }));
}

/** Short button text; the task title above already names the subject. */
const LINK_LABEL: Partial<Record<ManagerTask["kind"], string>> = {
  scouting_draw: "Zur Auslage",
  staff_offer: "Angebot ansehen",
  auction: "Zur Auktion",
  comeback_bonus: "Bonus wählen",
};

function linkLabel(task: ManagerTask) {
  return LINK_LABEL[task.kind] ?? task.title;
}

export function taskHref(roomCode: string, task: Pick<ManagerTask, "view" | "anchor">) {
  return `/games/${roomCode}?view=${task.view}${task.anchor ? `#${task.anchor}` : ""}`;
}

const GROUP_LABEL: Record<ManagerTaskGroup, string> = {
  now: "Jetzt nötig",
  optional: "Optional",
  waiting: "Warten",
  done: "Erledigt",
};

const GROUP_ICON = { now: CircleDot, optional: Sparkles, waiting: Clock, done: Check } as const;

/**
 * The one action of a task. Forms for actions that happen right here
 * (finish phase, start next phase, ready), links for everything that is done
 * in another view. Server actions stay the same as before.
 */
export function TaskAction({
  className,
  snapshot,
  task,
  tone = "primary",
  onNavigate,
}: {
  className?: string;
  snapshot: LobbySnapshot;
  task: ManagerTask;
  tone?: "primary" | "secondary";
  onNavigate?: () => void;
}) {
  const variant = tone === "primary" ? "primary" : "outline";
  const hidden = (
    <>
      <input name="game_id" type="hidden" value={snapshot.game.id} />
      <input name="room_code" type="hidden" value={snapshot.game.room_code} />
    </>
  );

  if (task.group === "waiting" || task.kind === "wait" || task.kind === "result") {
    return null;
  }

  if (task.kind === "phase_done") {
    const undo = task.group === "done";
    return (
      <form action={setPhaseDoneAction} className={className}>
        {hidden}
        <input name="done" type="hidden" value={undo ? "false" : "true"} />
        <Button className="w-full" type="submit" variant={undo ? "ghost" : variant} size={undo ? "sm" : "md"}>
          {undo ? "Doch nicht fertig" : task.title}
        </Button>
      </form>
    );
  }

  if (task.kind === "host_advance") {
    return (
      <form action={advancePhaseAction} className={className}>
        {hidden}
        <Button className="w-full" type="submit" variant={variant}>
          {task.title}
        </Button>
      </form>
    );
  }

  if (task.kind === "market_setup") {
    return (
      <form action={initializeDeadlineDayAction} className={className}>
        {hidden}
        <Button className="w-full" type="submit" variant={variant}>
          {task.title}
        </Button>
      </form>
    );
  }

  if (task.kind === "ready") {
    if (task.group === "done") return null;
    return (
      <form action={setReadyFromDashboardAction} className={className}>
        {hidden}
        <input name="ready" type="hidden" value="true" />
        <Button className="w-full" type="submit" variant={variant}>
          {task.title}
        </Button>
      </form>
    );
  }

  if (task.kind === "start_game") {
    return (
      <form action={startGameFromDashboardAction} className={className}>
        {hidden}
        <Button className="w-full" type="submit" variant={variant}>
          {task.title}
        </Button>
      </form>
    );
  }

  if (task.kind === "choice" && task.choiceId) {
    return (
      <Button
        className={cn("w-full", className)}
        onClick={() => {
          openChoice(task.choiceId!);
          onNavigate?.();
        }}
        type="button"
        variant={variant}
      >
        Entscheidung öffnen
      </Button>
    );
  }

  if (task.group === "done") return null;

  return (
    <Link
      className={cn(
        "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-offset-2",
        tone === "primary"
          ? "bg-[var(--sc-lime)] text-[var(--sc-lime-ink)] hover:brightness-110"
          : "border border-[var(--sc-line-strong)] text-[var(--sc-text)] hover:bg-white/5",
        className,
      )}
      href={taskHref(snapshot.game.room_code, task)}
      onClick={onNavigate}
    >
      {linkLabel(task)}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

/** Compact list entry with title, reason and action. */
export function TaskRow({
  highlight,
  onNavigate,
  snapshot,
  task,
}: {
  highlight?: boolean;
  onNavigate?: () => void;
  snapshot: LobbySnapshot;
  task: ManagerTask;
}) {
  const Icon = GROUP_ICON[task.group];
  return (
    <li className="flex flex-col gap-3 border-t border-[var(--sc-line)] py-3 first:border-t-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0",
            task.group === "now" && "text-[var(--sc-amber)]",
            task.group === "optional" && "text-sky-300",
            task.group === "waiting" && "text-[var(--sc-muted)]",
            task.group === "done" && "text-[var(--sc-lime)]",
          )}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="font-semibold text-[var(--sc-text)]">
            {task.title}
            {task.host ? <span className="ml-2 rounded bg-sky-500/15 px-1.5 py-0.5 text-xs font-medium text-sky-200">Host</span> : null}
          </p>
          <p className="mt-0.5 text-sm text-[var(--sc-muted)]">{task.reason}</p>
        </div>
      </div>
      <TaskAction className="sm:w-56 sm:shrink-0" onNavigate={onNavigate} snapshot={snapshot} task={task} tone={highlight ? "primary" : "secondary"} />
    </li>
  );
}

/** All tasks grouped: Jetzt nötig, Optional, Warten, Erledigt. */
export function TaskGroups({
  onNavigate,
  snapshot,
  tasks,
  skipId,
}: {
  onNavigate?: () => void;
  snapshot: LobbySnapshot;
  tasks: ManagerTasks;
  /** A task already shown elsewhere (the highlighted one). */
  skipId?: string;
}) {
  const groups: ManagerTaskGroup[] = ["now", "optional", "waiting", "done"];
  const visible = tasks.tasks.filter((task) => task.id !== skipId);
  if (visible.length === 0) {
    return <p className="text-sm text-[var(--sc-muted)]">{tasks.state === "loading" ? "Spielstand wird geladen …" : "Keine weiteren Aufgaben."}</p>;
  }
  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const entries = visible.filter((task) => task.group === group);
        if (entries.length === 0) return null;
        return (
          <section key={group} aria-label={GROUP_LABEL[group]}>
            <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--sc-muted)]">
              {GROUP_LABEL[group]} <span className="tabular-nums">({entries.length})</span>
            </h3>
            <ul className="mt-1">
              {entries.map((task) => (
                <TaskRow highlight={task.id === tasks.primary?.id} key={task.id} onNavigate={onNavigate} snapshot={snapshot} task={task} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Header button "Aufgaben (n)" with the full list in a modal dialog. */
export function TaskSheetButton({ className, snapshot, tasks }: { className?: string; snapshot: LobbySnapshot; tasks: ManagerTasks }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Native <dialog>: focus stays inside, Escape closes, focus returns to the button.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => triggerRef.current?.focus();
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  const close = () => dialogRef.current?.close();
  const count = tasks.openCount;

  return (
    <>
      <button
        aria-haspopup="dialog"
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition",
          count > 0
            ? "border-[var(--sc-lime)]/70 bg-[var(--sc-lime)]/10 text-[var(--sc-text)] hover:bg-[var(--sc-lime)]/20"
            : "border-[var(--sc-line-strong)] text-[var(--sc-text)] hover:bg-white/5",
          className,
        )}
        onClick={() => dialogRef.current?.showModal()}
        ref={triggerRef}
        type="button"
      >
        <ListChecks className="h-4 w-4" aria-hidden />
        <span className="max-[359px]:sr-only">Aufgaben</span>
        <span
          className={cn(
            "grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums",
            count > 0 ? "bg-[var(--sc-lime)] text-[var(--sc-lime-ink)]" : "bg-white/10 text-[var(--sc-muted)]",
          )}
        >
          {count}
        </span>
        <span className="sr-only">{count === 1 ? "offene Aufgabe" : "offene Aufgaben"}</span>
      </button>
      <dialog
        aria-labelledby="task-sheet-title"
        className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-[var(--sc-line-strong)] bg-[var(--sc-surface)] p-0 text-[var(--sc-text)] shadow-2xl backdrop:bg-black/70 sm:m-auto sm:max-w-xl sm:rounded-2xl"
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        ref={dialogRef}
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--sc-line)] px-5 py-3">
            <div>
              <h2 className="text-lg font-bold" id="task-sheet-title">
                Deine Aufgaben
              </h2>
              <p className="text-sm text-[var(--sc-muted)]">{tasks.progress}</p>
            </div>
            <button aria-label="Schließen" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-white/5" onClick={close} type="button">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <TaskGroups onNavigate={close} snapshot={snapshot} tasks={tasks} />
          </div>
        </div>
      </dialog>
    </>
  );
}
