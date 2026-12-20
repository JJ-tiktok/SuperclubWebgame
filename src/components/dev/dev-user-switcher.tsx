"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { switchDevUserAction } from "@/app/dev-auth-actions";
import { DEV_USERS } from "@/lib/auth/dev-users";
import { cn } from "@/lib/utils";

/** Local test mode: pick which test player this browser tab plays as. */
export function DevUserSwitcher({ current }: { current: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="fixed bottom-[calc(var(--dock-h,0px)+4.5rem)] left-3 z-50 flex items-center gap-1 sm:bottom-[calc(var(--dock-h,0px)+0.75rem)] sm:left-16 rounded-lg border border-amber-600 bg-zinc-950/95 p-1 text-xs shadow-lg shadow-black/40">
      <span className="px-1.5 font-semibold text-amber-300">Testmodus</span>
      {DEV_USERS.map((user) => (
        <button
          className={cn(
            "rounded-md px-2 py-1 font-medium",
            user.userId === current ? "bg-amber-400 text-zinc-950" : "text-zinc-300 hover:bg-zinc-800",
          )}
          disabled={pending}
          key={user.userId}
          onClick={() =>
            startTransition(async () => {
              await switchDevUserAction(user.userId);
              router.refresh();
            })
          }
          type="button"
        >
          {user.displayName}
        </button>
      ))}
    </div>
  );
}
