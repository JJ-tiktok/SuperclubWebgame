"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { switchDevUserAction } from "@/app/dev-auth-actions";
import { DEV_USERS } from "@/lib/auth/dev-users";
import { cn } from "@/lib/utils";

/** Local test mode: pick which test player this browser tab plays as. */
export function DevUserSwitcher({ current }: { current: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Collapsed to a small tag so it never covers game actions; dialogs and hints stay above it.
  const [open, setOpen] = useState(false);
  const currentUser = DEV_USERS.find((user) => user.userId === current);

  return (
    <div className="fixed right-2 top-[4.25rem] z-30 flex items-center gap-1 rounded-lg border border-amber-600 bg-zinc-950/95 p-1 text-xs shadow-lg shadow-black/40 lg:bottom-[calc(var(--dock-h,0px)+0.75rem)] lg:left-4 lg:top-auto">
      <button
        aria-expanded={open}
        className="rounded-md px-1.5 py-1 font-semibold text-amber-300 hover:bg-zinc-800"
        onClick={() => setOpen((value) => !value)}
        title="Testmodus: Spieler wechseln"
        type="button"
      >
        {open ? "Testmodus" : `Test · ${currentUser?.displayName ?? "?"}`}
      </button>
      {open && DEV_USERS.map((user) => (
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
