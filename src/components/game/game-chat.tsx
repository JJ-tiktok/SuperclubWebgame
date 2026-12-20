"use client";

import { MessageCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { sendChatMessageAction } from "@/app/games/chat-actions";
import type { ChatMessageSnapshot, LobbySnapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

const QUICK_REACTIONS = ["👏", "😂", "🔥", "😭", "⚽", "💪", "🤡", "😤"];
const MAX_LENGTH = 500;

const seenListeners = new Set<() => void>();

function seenKey(scope: string) {
  return `superclub:chat-seen:${scope}`;
}

function readSeen(scope: string) {
  try {
    return window.localStorage.getItem(seenKey(scope)) ?? "";
  } catch {
    return "";
  }
}

function writeSeen(scope: string, iso: string) {
  try {
    if ((window.localStorage.getItem(seenKey(scope)) ?? "") >= iso) return;
    window.localStorage.setItem(seenKey(scope), iso);
  } catch {
    return;
  }
  seenListeners.forEach((listener) => listener());
}

function subscribeSeen(listener: () => void) {
  seenListeners.add(listener);
  return () => seenListeners.delete(listener);
}

/** A message of only a few emojis is a reaction and is shown large. */
function isReaction(body: string) {
  return /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|\s)+$/u.test(body) && [...body.replace(/\s/g, "")].length <= 6;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

export function GameChat({ currentUserId, snapshot }: { currentUserId: string; snapshot: LobbySnapshot }) {
  const gameId = snapshot.game.id;
  // Per game and player, so two players sharing a browser keep their own unread count.
  const seenScope = `${gameId}:${currentUserId}`;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<ChatMessageSnapshot[]>([]);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const lastSeen = useSyncExternalStore(subscribeSeen, () => readSeen(seenScope), () => "");

  // Messages from the live snapshot plus own messages the poll has not delivered yet.
  const fromSnapshot = snapshot.chat ?? [];
  const known = new Set(fromSnapshot.map((message) => message.id));
  const messages = [...fromSnapshot, ...sent.filter((message) => !known.has(message.id))];
  const latestAt = messages.at(-1)?.created_at ?? "";
  const unread = messages.filter((message) => message.clerk_user_id !== currentUserId && message.created_at > lastSeen).length;

  const nameByUser = new Map(snapshot.members.map((member) => [member.clerk_user_id, member.display_name]));
  const clubByUser = new Map(snapshot.clubs.map((club) => [club.clerk_user_id, club]));

  useEffect(() => {
    if (!open) return;
    if (latestAt) writeSeen(seenScope, latestAt);
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, latestAt, seenScope]);

  function send(body: string) {
    const text = body.trim();
    if (!text || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await sendChatMessageAction(gameId, text);
      if (result.ok) {
        setSent((current) => [...current, result.message].slice(-20));
        if (text === draft.trim()) setDraft("");
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <button
        aria-label={open ? "Chat schließen" : unread > 0 ? `Chat öffnen, ${unread} neue Nachrichten` : "Chat öffnen"}
        className="fixed bottom-[calc(var(--dock-h,0px)+0.75rem)] right-4 z-40 grid h-12 w-12 place-items-center rounded-full border border-[var(--club-border)] bg-zinc-900 text-zinc-100 shadow-lg shadow-black/40 hover:bg-zinc-800"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        {!open && unread > 0 ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lime-300 px-1 text-[11px] font-bold text-zinc-950">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <section
          aria-label="Chat"
          className="fixed inset-x-0 bottom-0 z-40 flex h-[70dvh] flex-col rounded-t-xl border border-zinc-700 bg-zinc-950/97 shadow-2xl shadow-black backdrop-blur sm:inset-x-auto sm:bottom-[calc(var(--dock-h,0px)+4.5rem)] sm:right-4 sm:h-[32rem] sm:w-96 sm:rounded-xl"
        >
          <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
            <h2 className="text-sm font-semibold text-zinc-100">Chat</h2>
            <button
              aria-label="Chat schließen"
              className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              onClick={() => setOpen(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" ref={listRef}>
            {messages.length === 0 ? (
              <p className="mt-6 text-center text-sm text-zinc-500">Noch keine Nachrichten. Zeit für die erste Kampfansage.</p>
            ) : null}
            {messages.map((message) => {
              const own = message.clerk_user_id === currentUserId;
              const club = clubByUser.get(message.clerk_user_id);
              const name = club?.club_name ?? nameByUser.get(message.clerk_user_id) ?? "Unbekannt";
              const reaction = isReaction(message.body);
              return (
                <div className={cn("flex flex-col", own ? "items-end" : "items-start")} key={message.id}>
                  <span className="mb-0.5 flex items-center gap-1.5 px-1 text-[11px] text-zinc-500">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: club?.club_color ?? "#71717a" }} aria-hidden />
                    {own ? "Du" : name} · {formatTime(message.created_at)}
                  </span>
                  {reaction ? (
                    <span className="px-1 text-3xl leading-tight">{message.body}</span>
                  ) : (
                    <p
                      className={cn(
                        "max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-1.5 text-sm",
                        own ? "bg-lime-300 text-zinc-950" : "bg-zinc-800 text-zinc-100",
                      )}
                    >
                      {message.body}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-zinc-800 px-3 pb-3 pt-2">
            <div className="mb-2 flex justify-between gap-1">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  aria-label={`${emoji} senden`}
                  className="rounded-md px-1.5 py-1 text-xl hover:bg-zinc-800 disabled:opacity-50"
                  disabled={pending}
                  key={emoji}
                  onClick={() => send(emoji)}
                  type="button"
                >
                  {emoji}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                send(draft);
              }}
            >
              <input
                aria-label="Nachricht"
                className="h-10 min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-lime-300 focus:outline-none sm:text-sm"
                maxLength={MAX_LENGTH}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Nachricht …"
                value={draft}
              />
              <button
                aria-label="Senden"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-lime-300 text-zinc-950 hover:bg-lime-200 disabled:opacity-50"
                disabled={pending || !draft.trim()}
                type="submit"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
            {error ? <p className="mt-1.5 text-xs text-rose-300">{error}</p> : null}
          </div>
        </section>
      ) : null}
    </>
  );
}
