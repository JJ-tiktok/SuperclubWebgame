/**
 * Local test mode: with DEV_AUTH_BYPASS=1 in .env.local, `npm run dev` on
 * localhost signs in as one of these test players instead of using Clerk.
 * Production builds never enable it (NODE_ENV is "production" there).
 */
export const DEV_USER_COOKIE = "sc-dev-user";

export const DEV_USERS = [
  { userId: "dev-user-1", displayName: "Test 1" },
  { userId: "dev-user-2", displayName: "Test 2" },
  { userId: "dev-user-3", displayName: "Test 3" },
  { userId: "dev-user-4", displayName: "Test 4" },
] as const;

export function isDevAuthBypassEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.DEV_AUTH_BYPASS === "1";
}

export function isLocalHost(host: string | null | undefined): boolean {
  const name = (host ?? "").toLowerCase().replace(/:\d+$/, "");
  return name === "localhost" || name === "127.0.0.1" || name === "[::1]" || name.endsWith(".localhost");
}

export function resolveDevUser(cookieValue: string | null | undefined) {
  return DEV_USERS.find((user) => user.userId === cookieValue) ?? DEV_USERS[0];
}
