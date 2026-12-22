import { UserButton } from "@clerk/nextjs";
import { DevAdminMenu } from "@/components/dev/dev-admin-menu";
import { LobbyArt } from "@/components/game/art/game-art";
import { LobbyEntryForms } from "@/components/lobby/lobby-entry-forms";
import { SavedGamesList } from "@/components/lobby/saved-games-list";
import { getActiveCpuTeams } from "@/lib/lobby/cpu-teams";
import { getDb } from "@/db/client";
import { getSavedGamesForCurrentUser } from "@/lib/lobby/data";
import { DEFAULT_LOBBY_SETTINGS, normalizeRoomCode, validateRoomCode } from "@/lib/lobby/rules";
import type { SavedGameSummary } from "@/lib/lobby/types";
import { getErrorMessage } from "@/lib/errors";
import { isDevEnvironment } from "@/lib/dev/dev-tools";

export const dynamic = "force-dynamic";

export default async function LobbyPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const inviteCode = typeof code === "string" && validateRoomCode(code) ? normalizeRoomCode(code) : undefined;
  let savedGames: SavedGameSummary[] = [];
  let savedGamesIssue = "";
  let cpuTeamsIssue = "";
  let cpuTeams: Awaited<ReturnType<typeof getActiveCpuTeams>> = [];

  const [savedGamesResult, cpuTeamsResult] = await Promise.allSettled([
    getSavedGamesForCurrentUser(),
    getActiveCpuTeams(getDb()),
  ]);

  if (savedGamesResult.status === "fulfilled") {
    savedGames = savedGamesResult.value;
  } else {
    savedGamesIssue = getErrorMessage(savedGamesResult.reason, "Spielstände konnten nicht geladen werden.");
  }

  if (cpuTeamsResult.status === "fulfilled") {
    cpuTeams = cpuTeamsResult.value;
  } else {
    cpuTeamsIssue = getErrorMessage(cpuTeamsResult.reason, "CPU-Mannschaften konnten nicht geladen werden.");
  }

  const showDevMenu = isDevEnvironment();

  return (
    <main className="min-h-screen bg-[var(--sc-bg)] px-4 py-4 text-[var(--sc-text)] sm:px-6 sm:py-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl space-y-8">
        <header className="relative isolate flex min-h-52 flex-col justify-between gap-8 overflow-hidden rounded-3xl border border-[var(--sc-line)] p-5 sm:min-h-64 sm:p-8">
          <LobbyArt />
          <div className="flex items-center justify-between gap-4">
            <p className="text-2xl font-black italic tracking-tighter">
              SUPER<span className="text-[var(--sc-lime)]">CLUB</span>
            </p>
            <UserButton />
          </div>
          <div>
            <h1 className="max-w-xl text-balance text-3xl font-bold tracking-tight sm:text-5xl">Bau deinen Club. Schlag deine Freunde.</h1>
            <p className="mt-2 max-w-lg text-zinc-200">Starte eine neue Runde, tritt mit einem Code bei oder spiel dort weiter, wo ihr aufgehört habt.</p>
          </div>
        </header>

        {[savedGamesIssue, cpuTeamsIssue].filter(Boolean).map((issue) => (
          <p className="rounded-xl border border-[var(--sc-amber)]/50 bg-[var(--sc-amber)]/10 px-4 py-3 text-sm" key={issue} role="alert">
            {issue}
          </p>
        ))}

        {inviteCode ? null : <SavedGamesList games={savedGames} />}
        <LobbyEntryForms cpuTeams={cpuTeams} defaultSettings={DEFAULT_LOBBY_SETTINGS} inviteCode={inviteCode} />
        {inviteCode ? <SavedGamesList games={savedGames} /> : null}
        {showDevMenu ? <DevAdminMenu variant="panel" /> : null}
      </div>
    </main>
  );
}
