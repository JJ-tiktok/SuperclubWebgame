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
