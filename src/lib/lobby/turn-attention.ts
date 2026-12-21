import { getManagerTasks } from "./manager-tasks";
import type { LobbySnapshot } from "./types";

/**
 * What the current user has to do right now, if anything. Derived from the
 * same task list as the dashboard and the header counter. `key` is the task id:
 * it changes for every new task (new phase, draft turn, auction round, third),
 * so the client alerts once per task and not on every snapshot.
 */
export type TurnAttention = { key: string; kind: string; title: string; reason: string; message: string; view: string; anchor?: string };

export function getTurnAttention(snapshot: LobbySnapshot, currentUserId: string): TurnAttention | null {
  const { primary, state } = getManagerTasks(snapshot, currentUserId);
  if (state !== "active" || !primary || primary.group !== "now") {
    return null;
  }
  return {
    key: primary.id,
    kind: primary.kind,
    title: primary.title,
    reason: primary.reason,
    message: `${primary.title}. ${primary.reason}`.trim(),
    view: primary.view,
    anchor: primary.anchor,
  };
}
