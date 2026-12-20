import "server-only";
import { auth as clerkAuth, currentUser as clerkCurrentUser } from "@clerk/nextjs/server";
import { cookies, headers } from "next/headers";
import { DEV_USER_COOKIE, isDevAuthBypassEnabled, isLocalHost, resolveDevUser } from "./dev-users";

/**
 * The signed-in user. Same shape as Clerk's auth()/currentUser() for what the
 * app uses; in the local test mode (see dev-users.ts) it returns the chosen
 * test player.
 */
async function getDevUser() {
  if (!isDevAuthBypassEnabled()) return null;
  const host = (await headers()).get("host");
  if (!isLocalHost(host)) return null;
  return resolveDevUser((await cookies()).get(DEV_USER_COOKIE)?.value);
}

export async function auth(): Promise<{ userId: string | null }> {
  const devUser = await getDevUser();
  if (devUser) return { userId: devUser.userId };
  const { userId } = await clerkAuth();
  return { userId };
}

export type AppUser = {
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  imageUrl: string | null;
  emailAddresses: Array<{ emailAddress: string }>;
};

export async function currentUser(): Promise<AppUser | null> {
  const devUser = await getDevUser();
  if (devUser) {
    return { firstName: devUser.displayName, lastName: null, username: devUser.userId, imageUrl: null, emailAddresses: [] };
  }
  return clerkCurrentUser();
}

export async function getDevAuthState() {
  const devUser = await getDevUser();
  return devUser ? { current: devUser.userId } : null;
}
