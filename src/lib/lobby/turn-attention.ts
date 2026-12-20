import type { LobbySnapshot } from "./types";

/**
 * What the current user has to do right now, if anything. `key` changes when a
 * new task appears (new phase, new draft turn, host may advance), so the client
 * alerts once per task and not on every snapshot.
 */
export type TurnAttention = { key: string; message: string };

const PHASE_TASK: Partial<Record<LobbySnapshot["game"]["phase"], string>> = {
  draft: "Draft beendet: Melde dich als fertig.",
  offseason_finance: "Die Finanzen der Offseason warten auf dich.",
  offseason_training: "Training: Du bist dran.",
  offseason_scouting: "Scouting: Du bist dran.",
  offseason_investments: "Investitionen: Du bist dran.",
  off_season: "Offseason: Du bist dran.",
  deadline_day: "Deadline Day läuft: Du bist dran.",
  prematch: "Stell deine Aufstellung für den Spieltag auf.",
  match: "Der Spieltag wartet auf dich.",
  season: "Die Saison wartet auf dich.",
  season_end: "Saisonende: Schau dir die Abrechnung an.",
  champions_league: "Europapokal: Du bist dran.",
};

export function getTurnAttention(snapshot: LobbySnapshot, currentUserId: string): TurnAttention | null {
  const { game } = snapshot;
  const ownClub = snapshot.clubs.find((club) => club.clerk_user_id === currentUserId);
  if (!ownClub || game.phase === "lobby" || game.phase === "completed") {
    return null;
  }
  const seasonNumber = Number(game.settings?.seasonNumber ?? 1);
  const base = `${game.phase}:${seasonNumber}`;

  if (game.phase === "draft" && game.current_turn_club_id) {
    return game.current_turn_club_id === ownClub.id
      ? { key: `${base}:draft:${snapshot.clubs.reduce((n, c) => n + (c.squad_size ?? 0), 0)}`, message: "Draft: Du bist am Zug." }
      : null;
  }

  // Auctions run in turns even after a manager marked the phase as done.
  const auction = game.phase === "deadline_day" ? snapshot.deadline?.active_auction : null;
  if (auction?.current_bid_club_id === ownClub.id) {
    return {
      key: `${base}:auction:${auction.id}:${auction.bids.length}:${auction.passed_club_ids.length}`,
      message: `Auktion: Du bist am Zug (${auction.player.display_name}).`,
    };
  }

  const pendingChoice = snapshot.club_overview?.pending_game_changer_choices?.[0];
  if (pendingChoice) {
    return { key: `${base}:choice:${pendingChoice.id}`, message: "Eine Game-Changer-Entscheidung wartet auf dich." };
  }

  const ownMember = snapshot.members.find((member) => member.clerk_user_id === currentUserId);
  if (ownMember && !ownMember.phase_done) {
    return { key: `${base}:todo`, message: PHASE_TASK[game.phase] ?? "Du bist dran." };
  }

  const isHost = game.host_clerk_user_id === currentUserId;
  const allDone = snapshot.members.length > 0 && snapshot.members.every((member) => member.phase_done);
  if (isHost && allDone) {
    return { key: `${base}:host-advance`, message: "Alle sind fertig: Du kannst die nächste Phase starten." };
  }
  return null;
}
