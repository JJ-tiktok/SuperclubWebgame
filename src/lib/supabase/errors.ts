/** Failed database queries (Drizzle wraps them with the SQL text and parameters). */
function isDatabaseError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as Record<string, unknown>;
  return (
    (typeof record.query === "string" && "params" in record) ||
    (typeof record.code === "string" && typeof record.severity === "string")
  );
}

export function getErrorMessage(error: unknown, fallback: string) {
  // Never show SQL or database internals to players; keep them in the server log.
  if (isDatabaseError(error)) {
    console.error("[db]", error);
    return fallback;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return error.message;
  }

  return fallback;
}

export function getSupabaseSetupHint(error: unknown) {
  const message = getErrorMessage(error, "");

  if (
    message.includes("game_saves") ||
    message.includes("save_name") ||
    message.includes("save_status") ||
    message.includes("save_version") ||
    message.includes("last_saved_at") ||
    message.includes("club_template_id") ||
    message.includes("club_slogan") ||
    message.includes("club_color") ||
    message.includes("club_templates") ||
    message.includes("live_seq") ||
    message.includes("Could not find")
  ) {
    if (message.includes("live_seq")) {
      return "Die Live-Events-Erweiterung fehlt. Bitte supabase/live_events_upgrade.sql im Supabase SQL Editor ausfuehren.";
    }
    return "Die Lobby-Schema-Erweiterungen fehlen. Bitte supabase/save_state_upgrade.sql im Supabase SQL Editor ausfuehren.";
  }

  if (message.includes("fetch failed") || message.includes("ENOTFOUND")) {
    return "Supabase ist nicht erreichbar. Bitte NEXT_PUBLIC_SUPABASE_URL pruefen. Sie sollte wie https://<project-ref>.supabase.co aussehen.";
  }

  return null;
}
