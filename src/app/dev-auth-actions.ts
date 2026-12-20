"use server";

import { cookies, headers } from "next/headers";
import { DEV_USER_COOKIE, DEV_USERS, isDevAuthBypassEnabled, isLocalHost } from "@/lib/auth/dev-users";

/** Local test mode only: switch the test player this browser plays as. */
export async function switchDevUserAction(userId: string): Promise<void> {
  if (!isDevAuthBypassEnabled() || !isLocalHost((await headers()).get("host"))) return;
  if (!DEV_USERS.some((user) => user.userId === userId)) return;
  (await cookies()).set(DEV_USER_COOKIE, userId, { path: "/", sameSite: "lax", httpOnly: true });
}
