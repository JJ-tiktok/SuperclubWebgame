/**
 * One answer to "what is open for me?" for every place in the UI: header
 * counter, dashboard, task list, turn alert and navigation badges.
 *
 * Pure: derives everything from the merged LobbySnapshot and the user id.
 * The rules mirror the server checks (season-server advancePhase, lineup lock,
 * auctions, scouting); the server stays the authority, this only explains.
 */
import { getContinentalRoundLabel } from "./continental-cup";
import { getPublicShootout } from "./shootout";
import { getInvestmentActionLimit } from "./endgame-facilities";
import { getLineupLockValidation } from "./lineup-lock-validation";
import { shouldUseDefaultGivenKeeper } from "./lineup-assignments";
import { getNextLobbyPhase, getPhaseLabel } from "./phases";
import { canStartLobby } from "./rules";
import { isSuperclub2 } from "./ruleset";
import type { LobbySnapshot } from "./types";

export type ManagerTaskGroup = "now" | "optional" | "waiting" | "done";

/** Views a task can point to; same ids as `?view=` in the game URL. */
export type ManagerTaskView =
  | "dashboard"
  | "draft"
  | "training"
  | "scouting"
  | "grounds"
  | "squad"
  | "lineup"
  | "matchday"
  | "deadline"
  | "continental"
  | "office"
  | "game_end";

export type ManagerTaskKind =
  | "philosophy"
  | "ready"
  | "start_game"
  | "draft_pick"
  | "choice"
  | "scouting_draw"
  | "staff_offer"
  | "board_goal"
  | "contract"
  | "contract_bids"
  | "player_choice"
  | "auction"
  | "lineup_check"
  | "lineup_lock"
  | "simulate"
  | "third"
  | "secret_weapon"
  | "training"
  | "scouting"
  | "investment"
  | "sponsor"
  | "comeback_bonus"
  | "phase_done"
  | "host_advance"
  | "market_setup"
  | "schedule"
  | "season_summary"
  | "continental"
  | "game_end"
  | "result"
  | "wait";

export type ManagerTask = {
  /** Stable identity: game, club, season, phase and the concrete object. Never names. */
  id: string;
  clubId: string | null;
  group: ManagerTaskGroup;
  kind: ManagerTaskKind;
  /** Verb + object, e.g. "Aufstellung bestätigen". */
  title: string;
  /** One short sentence why or what for. */
  reason: string;
  view: ManagerTaskView;
  /** Section id on the target view. */
  anchor?: string;
  /** Pending game-changer choice to open. */
  choiceId?: string;
  /** Only the host can do this. */
  host?: boolean;
};

export type ManagerTasksState = "loading" | "active" | "spectator" | "finished";

export type ManagerTasks = {
  state: ManagerTasksState;
  tasks: ManagerTask[];
  /** The one task to highlight: first "now" task, else the first waiting reason. */
  primary: ManagerTask | null;
  /** Own, currently doable, required tasks (each id once). */
  openCount: number;
  /** Clubs (names) the game waits for in this phase. */
  waitingFor: string[];
  /** Short status line such as "1 von 2 fertig". */
  progress: string;
};

const GROUP_ORDER: Record<ManagerTaskGroup, number> = { now: 0, waiting: 1, optional: 2, done: 3 };

/**
 * Order inside a group: a missing prerequisite first, then the own running
 * turn (draft, auction), own decisions, the current game action, finishing
 * the phase and finally host actions.
 */
const KIND_ORDER: Record<ManagerTaskKind, number> = {
  schedule: 0,
  market_setup: 0,
  lineup_check: 0,
  draft_pick: 1,
  auction: 1,
  choice: 2,
  scouting_draw: 3,
  staff_offer: 3,
  contract: 1,
  contract_bids: 1,
  player_choice: 3,
  board_goal: 4,
  lineup_lock: 4,
  simulate: 4,
  third: 4,
  continental: 4,
  season_summary: 4,
  philosophy: 3,
  ready: 4,
  game_end: 4,
  phase_done: 5,
  start_game: 6,
  host_advance: 6,
  secret_weapon: 7,
  training: 7,
  scouting: 7,
  investment: 7,
  sponsor: 7,
  comeback_bonus: 7,
  result: 8,
  wait: 8,
};

function seasonOf(snapshot: LobbySnapshot) {
  return Number(snapshot.game.settings?.seasonNumber ?? 1);
}

function phaseCompletionTitle(phase: string): string {
  switch (phase) {
    case "draft":
      return "Draft abschließen";
    case "off_season":
    case "offseason_finance":
    case "offseason_training":
    case "offseason_scouting":
    case "offseason_investments":
      return "Saisonpause abschließen";
    case "deadline_day":
      return "Deadline Day abschließen";
    case "season":
    case "prematch":
    case "match":
      return "Saison abschließen";
    case "season_end":
      return "Saisonbilanz bestätigen";
    case "champions_league":
      return "Pokalrunde abschließen";
    default:
      return "Phase abschließen";
  }
}

function formatMillions(value: number) {
  return `${new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(value / 1_000_000)} Mio. €`;
}

/** Everything the current manager has to do, may do, waits for or has done. */
export function getManagerTasks(snapshot: LobbySnapshot | null | undefined, userId: string): ManagerTasks {
  if (!snapshot?.game) {
    return { state: "loading", tasks: [], primary: null, openCount: 0, waitingFor: [], progress: "Spielstand wird geladen" };
  }

  const { game } = snapshot;
  const phase = game.phase;
  const ownClub = snapshot.clubs.find((club) => club.clerk_user_id === userId);
  const isHost = game.host_clerk_user_id === userId;
  const season = seasonOf(snapshot);
  const key = (...parts: Array<string | number | null | undefined>) => [game.id, ownClub?.id ?? "-", season, phase, ...parts].join(":");
  const tasks: ManagerTask[] = [];
  const add = (task: Omit<ManagerTask, "clubId"> & { clubId?: string | null }) => {
    if (!tasks.some((existing) => existing.id === task.id)) tasks.push({ clubId: ownClub?.id ?? null, ...task });
  };

  const members = snapshot.members ?? [];
  const ownMember = members.find((member) => member.clerk_user_id === userId);
  const clubByUser = new Map(snapshot.clubs.map((club) => [club.clerk_user_id, club]));
  const notDone = members.filter((member) => !member.phase_done);
  const waitingFor = notDone
    .filter((member) => member.clerk_user_id !== userId)
    .map((member) => clubByUser.get(member.clerk_user_id)?.club_name ?? member.display_name);

  if (!ownClub) {
    return {
      state: "spectator",
      tasks: [],
      primary: null,
      openCount: 0,
      waitingFor,
      progress: "Du siehst bei diesem Spiel zu.",
    };
  }

  if (phase === "completed") {
    add({ id: key("end"), group: "now", kind: "game_end", title: "Endstand ansehen", reason: "Das Spiel ist beendet.", view: "game_end" });
    return finish(tasks, "finished", waitingFor, "Spiel beendet");
  }

  // Lobby: readiness of clubs, not phase_done.
  if (phase === "lobby") {
    const ready = snapshot.clubs.filter((club) => club.is_ready).length;
    if (!ownClub.philosophy_id) {
      add({ id: key("philosophy"), group: "now", kind: "philosophy", title: "Vereinsphilosophie wählen", reason: "Dein Langzeitziel für Extra-Prestige. Ohne Philosophie kann das Spiel nicht starten.", view: "dashboard", anchor: "philosophie" });
    }
    if (!ownClub.is_ready) {
      add({ id: key("ready"), group: "now", kind: "ready", title: "Bereitschaft melden", reason: "Danach kann der Host das Spiel starten.", view: "dashboard" });
    } else {
      add({ id: key("ready"), group: "done", kind: "ready", title: "Du bist bereit", reason: "Bereitschaft gemeldet.", view: "dashboard" });
    }
    if (isHost) {
      const start = canStartLobby(game, snapshot.clubs, userId);
      add({
        id: key("start"),
        group: start.ok ? "now" : "waiting",
        kind: "start_game",
        title: "Spiel starten",
        reason: start.ok ? "Alle Vereine sind bereit." : start.error,
        view: "dashboard",
        host: true,
      });
    }
    const lobbyWaiting = snapshot.clubs.filter((club) => !club.is_ready && club.id !== ownClub.id).map((club) => club.club_name);
    return finish(tasks, "active", lobbyWaiting, `${ready} von ${snapshot.clubs.length} bereit`);
  }

  // Decisions from game changers can appear in any phase and come first.
  for (const choice of snapshot.club_overview?.pending_game_changer_choices ?? []) {
    add({
      id: key("choice", choice.id),
      group: "now",
      kind: "choice",
      title: `Über „${choice.card.display_name}“ entscheiden`,
      reason: "Eine Ereigniskarte wartet auf deine Auswahl.",
      view: "dashboard",
      choiceId: choice.id,
    });
  }

  // Set by the phase helpers below; read after they ran.
  let phaseBlocker = null as string | null;
  // An own step that is still running (e.g. an unfinished own match) hides "finish the phase".
  let ownStepRunning = false;

  if (phase === "draft") {
    addDraftTasks();
  } else if (phase === "off_season" || phase.startsWith("offseason_")) {
    addOffseasonTasks();
    addRules2Tasks();
  } else if (phase === "deadline_day") {
    addDeadlineTasks();
  } else if (phase === "season" || phase === "prematch" || phase === "match") {
    if (!addSeasonTasks()) {
      return finish(tasks, "loading", waitingFor, "Spielstand wird geladen");
    }
  } else if (phase === "season_end") {
    // The summary is confirmed by finishing the phase itself (see phase_done below).
    // A separate "now" task here would hide that button and block the phase.
  } else if (phase === "champions_league") {
    addContinentalTasks();
  }

  // Finishing the phase only counts once nothing else required is open.
  const ownNowTasks = tasks.filter((task) => task.group === "now" && !task.host);
  const draftRunning = phase === "draft" && Boolean(game.current_turn_club_id);
  if (ownMember && !draftRunning) {
    if (!ownMember.phase_done) {
      if (ownNowTasks.length === 0 && !ownStepRunning) {
        add({
          id: key("phase_done"),
          group: "now",
          kind: "phase_done",
          title: phaseCompletionTitle(phase),
          reason:
            phase === "season_end"
              ? "Prüfe Platzierung und Prämien, dann bestätige die Bilanz."
              : "Melde, dass du in dieser Phase fertig bist.",
          view: "dashboard",
          ...(phase === "season_end" ? { anchor: "saisonbilanz" } : {}),
        });
      }
    } else {
      add({ id: key("phase_done"), group: "done", kind: "phase_done", title: "Du bist fertig", reason: "Du hast diese Phase abgeschlossen.", view: "dashboard" });
    }
  }

  // Host: the next phase once everybody is done and nothing blocks the server.
  if (isHost && !draftRunning) {
    const everyoneDone = members.length > 0 && notDone.length === 0;
    const nextPhase = getNextLobbyPhase(phase, game.settings);
    if (everyoneDone) {
      add({
        id: key("advance", nextPhase),
        group: phaseBlocker ? "waiting" : "now",
        kind: "host_advance",
        title: `${getPhaseLabel(nextPhase)} starten`,
        reason: phaseBlocker ?? "Alle Manager sind fertig.",
        view: "dashboard",
        host: true,
      });
    }
  }

  if (waitingFor.length > 0 && ownMember?.phase_done) {
    add({
      id: key("wait-members"),
      group: "waiting",
      kind: "wait",
      title: `Warten auf ${waitingFor.join(", ")}`,
      reason: "Sobald alle fertig sind, startet der Host die nächste Phase.",
      view: "dashboard",
    });
  }

  const doneCount = members.length - notDone.length;
  return finish(tasks, "active", waitingFor, members.length > 0 ? `${doneCount} von ${members.length} fertig` : "");

  // ----------------------------------------------------------------- phases

  function addDraftTasks() {
    const draft = snapshot!.draft;
    const turnClubId = game.current_turn_club_id ?? draft?.current_club_id ?? null;
    if (!turnClubId) return;
    const squadCount = draft?.squad_counts?.[ownClub!.id] ?? ownClub!.squad_size ?? 0;
    const pickInRound = (draft?.picks?.length ?? 0) + 1;
    const picksInRound = draft?.pick_order_club_ids?.length ?? snapshot!.clubs.length;
    const round = (draft?.round_index ?? 0) + 1;
    if (turnClubId === ownClub!.id) {
      add({
        id: key("draft", round, pickInRound),
        group: "now",
        kind: "draft_pick",
        title: "Spieler auswählen",
        reason: `Du wählst jetzt · Runde ${round} · Pick ${pickInRound} von ${picksInRound} · ${squadCount} im Kader`,
        view: "draft",
      });
    } else {
      const turnClub = snapshot!.clubs.find((club) => club.id === turnClubId);
      add({
        id: key("draft-wait", round, pickInRound),
        group: "waiting",
        kind: "wait",
        title: `${turnClub?.club_name ?? "Ein anderer Verein"} wählt gerade`,
        reason: `Runde ${round} · Pick ${pickInRound} von ${picksInRound} · du hast ${squadCount} im Kader`,
        view: "draft",
      });
    }
  }

  function addOffseasonTasks() {
    const overview = snapshot!.club_overview;
    const scouting = snapshot!.scouting;
    if (!overview) return;

    const openDraws = (scouting?.draws ?? []).filter((draw) => draw.club_id === ownClub!.id && draw.status === "drawn");
    for (const draw of openDraws) {
      add({
        id: key("draw", draw.id),
        group: "now",
        kind: "scouting_draw",
        title: `Scoutingkarte entscheiden: ${draw.player.display_name}`,
        reason: "Kaufen oder passen, bevor du die Saisonpause abschließt.",
        view: "scouting",
        anchor: "auslagen",
      });
    }

    if (overview.open_staff_offer) {
      add({
        id: key("staff", overview.open_staff_offer.id),
        group: "now",
        kind: "staff_offer",
        title: "Personal auswählen",
        reason: "Ein Personalangebot ist offen.",
        view: "grounds",
        anchor: "staff",
      });
    }

    const bonus = overview.last_place_bonus;
    if (bonus?.eligible && !bonus.pending_game_changer_choice) {
      add({ id: key("comeback"), group: "optional", kind: "comeback_bonus", title: "Comeback-Bonus wählen", reason: "Einmaliger Bonus, weil du Letzter warst.", view: "dashboard", anchor: "comeback-bonus" });
    }

    const training = overview.training?.status;
    if (training) {
      const left = Math.max(0, training.capacity_players - training.attempts_used);
      if (left > 0) {
        add({ id: key("training"), group: "optional", kind: "training", title: "Spieler trainieren", reason: `${left} von ${training.capacity_players} Versuchen übrig.`, view: "training" });
      } else if (training.capacity_players > 0) {
        add({ id: key("training"), group: "done", kind: "training", title: "Training ausgeschöpft", reason: `Alle ${training.capacity_players} Versuche genutzt.`, view: "training" });
      }
    }

    const scoutStatus = scouting?.status_by_club_id?.[ownClub!.id];
    if (scoutStatus && !scoutStatus.finished && openDraws.length === 0) {
      const left = Math.max(0, scoutStatus.capacity - scoutStatus.draw_count);
      if (left > 0) {
        add({ id: key("scouting"), group: "optional", kind: "scouting", title: "Scoutingkarte ziehen", reason: `${left} von ${scoutStatus.capacity} Karten übrig.`, view: "scouting" });
      }
    }
    if (scoutStatus && openDraws.length === 0 && (scoutStatus.finished || scoutStatus.draw_count >= scoutStatus.capacity)) {
      add({ id: key("scouting"), group: "done", kind: "scouting", title: "Scouting erledigt", reason: `${scoutStatus.draw_count} von ${scoutStatus.capacity} Karten gezogen und entschieden.`, view: "scouting" });
    }

    const extra = (overview.staff ?? []).reduce(
      (sum, staff) =>
        sum +
        ((staff.card.effects ?? []) as Array<{ type: string; extra?: number }>)
          .filter((effect) => effect.type === "investment_action_bonus")
          .reduce((acc, effect) => acc + (effect.extra ?? 0), 0),
      0,
    );
    const limit = getInvestmentActionLimit(extra, ownClub!.construction_yard_built ?? false);
    const used = (overview.investments ?? []).filter((investment) => investment.season_number === season).length;
    if (used < limit) {
      add({
        id: key("invest"),
        group: "optional",
        kind: "investment",
        title: "Verein ausbauen",
        reason: `${limit - used} von ${limit} Investitionen verfügbar.`,
        view: "grounds",
        anchor: "facilities",
      });
    } else {
      add({ id: key("invest"), group: "done", kind: "investment", title: "Ausbau ausgeschöpft", reason: `Alle ${limit} Investitionen dieser Saison genutzt.`, view: "grounds", anchor: "facilities" });
    }

    if (overview.sponsor_signing_allowed && !overview.sponsor_contract && overview.available_sponsor_deals.length > 0) {
      add({
        id: key("sponsor"),
        group: "optional",
        kind: "sponsor",
        title: "Sponsor wählen",
        reason: `${overview.available_sponsor_deals.length} Angebote verfügbar.`,
        view: "grounds",
        anchor: "sponsoring",
      });
    } else if (overview.sponsor_contract) {
      add({ id: key("sponsor"), group: "done", kind: "sponsor", title: "Sponsor unterschrieben", reason: "Du hast einen laufenden Sponsorvertrag.", view: "grounds", anchor: "sponsoring" });
    } else if (overview.sponsor_signing_allowed && overview.available_sponsor_deals.length === 0) {
      add({ id: key("sponsor"), group: "done", kind: "sponsor", title: "Kein Sponsor-Angebot", reason: "Gerade liegt kein Angebot für dich vor.", view: "grounds", anchor: "sponsoring" });
    }
  }

  /** Superclub 2.0: goal, contracts, sealed bids and choices. Mirrors getRules2OffseasonBlockers. */
  function addRules2Tasks() {
    const rules2 = snapshot!.rules2;
    if (!rules2) return;
    const { poker } = rules2;

    for (const contract of rules2.contracts.filter((entry) => entry.state === "pending")) {
      add({
        id: key("contract", contract.club_player_id),
        group: "now",
        kind: "contract",
        title: `Vertrag klären: ${contract.name}`,
        reason: `Für ${formatMillions(contract.renewal_cost)} verlängern oder ziehen lassen.`,
        view: "office",
        anchor: "contracts",
      });
    }

    const openListings = poker.listings.filter((listing) => listing.status === "open");
    if (openListings.length > 0 || poker.deciding_clubs.length > 0) {
      phaseBlocker = poker.deciding_clubs.length > 0 ? "Noch nicht alle Verträge sind geklärt." : "Der Vertragspoker läuft noch.";
    }
    if (poker.bidding_open && !poker.own_submitted) {
      const count = openListings.filter((listing) => !listing.own_player).length;
      add({
        id: key("bids", ...openListings.map((listing) => listing.id)),
        group: "now",
        kind: "contract_bids",
        title: count === 1 ? "Auf einen freien Star bieten oder passen" : `Auf ${count} freie Stars bieten oder passen`,
        reason: "Alle bieten verdeckt. Das höchste Gebot gewinnt.",
        view: "office",
        anchor: "poker",
      });
    } else if (openListings.length > 0) {
      const names = poker.deciding_clubs.length > 0 ? poker.deciding_clubs : poker.waiting_for;
      const others = names.filter((name) => name !== ownClub!.club_name);
      if (others.length > 0) {
        add({
          id: key("bids-wait"),
          group: "waiting",
          kind: "wait",
          title: `Vertragspoker: Warten auf ${others.join(", ")}`,
          reason: poker.deciding_clubs.length > 0 ? "Erst wenn alle Verträge geklärt sind, wird geboten." : "Danach werden alle Gebote aufgedeckt.",
          view: "office",
          anchor: "poker",
        });
      }
    }

    for (const offer of rules2.offers) {
      add({
        id: key("offer", offer.id),
        group: "now",
        kind: "player_choice",
        title: offer.kind === "nlz" ? "Talent auswählen" : "Scouting-Auftrag entscheiden",
        reason: `${offer.candidates.length} Spieler stehen zur Wahl.`,
        view: offer.kind === "nlz" ? "office" : "scouting",
        anchor: offer.kind === "nlz" ? "talents" : "auftrag",
      });
    }

    add({
      id: key("board"),
      group: rules2.board.chosen ? "done" : "now",
      kind: "board_goal",
      title: rules2.board.chosen ? "Vorstandsziel gewählt" : "Vorstandsziel wählen",
      reason: rules2.board.chosen ? "Du kannst es bis zum Ende der Saisonpause ändern." : "Bringt am Saisonende Prestige.",
      view: "office",
      anchor: "board",
    });

    if (rules2.season_sponsor.available) {
      add({ id: key("season-sponsor"), group: "optional", kind: "sponsor", title: "Saisonsponsor wählen", reason: "Geld für eine Saison, ohne Prestige.", view: "office", anchor: "season-sponsor" });
    }
  }

  function addDeadlineTasks() {
    const deadline = snapshot!.deadline;
    if (!deadline) return;
    if (deadline.auctions.length === 0 && !deadline.active_auction && !deadline.setup_error) {
      // Nothing can be finished before the market exists.
      ownStepRunning = true;
      phaseBlocker = "Der Transfermarkt ist noch nicht vorbereitet.";
      if (isHost) {
        add({
          id: key("market"),
          group: "now",
          kind: "market_setup",
          title: "Transfermarkt vorbereiten",
          reason: `Zieht ${deadline.auction_count} Spieler für die Auktionen. Danach können alle bieten.`,
          view: "deadline",
          host: true,
        });
      } else {
        add({
          id: key("market-wait"),
          group: "waiting",
          kind: "wait",
          title: "Spielleitung bereitet den Markt vor",
          reason: "Sobald die Auktionen stehen, kannst du bieten.",
          view: "deadline",
        });
      }
      return;
    }
    const auction = deadline.active_auction;
    const unresolved = deadline.auctions.filter((entry) => entry.status === "open" || entry.status === "scheduled" || entry.status === "resolving");
    if (unresolved.length > 0) {
      // The next turn can come any time: do not offer to finish while auctions are running.
      ownStepRunning = true;
      phaseBlocker = `Noch ${unresolved.length} Auktion${unresolved.length === 1 ? "" : "en"} offen.`;
    }
    if (!auction) return;

    const leaderId = [...auction.bids].sort((a, b) => b.amount - a.amount)[0]?.club_id ?? null;
    const leader = snapshot!.clubs.find((club) => club.id === leaderId);
    const highest = auction.current_amount > 0 ? `${leader ? `${leader.club_name} führt mit ` : "Höchstgebot "}${formatMillions(auction.current_amount)}` : `Mindestgebot ${formatMillions(auction.minimum_bid)}`;
    const turnClub = snapshot!.clubs.find((club) => club.id === auction.current_bid_club_id);

    if (auction.current_bid_club_id === ownClub!.id) {
      add({
        id: key("auction", auction.id, auction.bids.length, auction.passed_club_ids.length),
        group: "now",
        kind: "auction",
        title: `Auf ${auction.player.display_name} bieten oder passen`,
        reason: `${highest}. Du hast ${formatMillions(ownClub!.money ?? 0)}.`,
        view: "deadline",
        anchor: "active",
      });
    } else if (turnClub) {
      add({
        id: key("auction-wait", auction.id, auction.bids.length, auction.passed_club_ids.length),
        group: "waiting",
        kind: "wait",
        title: `${turnClub.club_name} ist am Zug`,
        reason: `Auktion ${auction.player.display_name} · ${highest}.`,
        view: "deadline",
      });
    }
  }

  /** Returns false when the season data is not loaded yet. */
  function addSeasonTasks(): boolean {
    const digest = snapshot!.own_fixture;
    if (!digest) return false;

    if (!digest.schedule_ready) {
      phaseBlocker = "Der Spielplan fehlt noch.";
      add({
        id: key("schedule"),
        group: isHost ? "now" : "waiting",
        kind: "schedule",
        title: isHost ? "Spielplan erstellen" : "Warten auf den Spielplan",
        reason: isHost ? "Erst danach können alle aufstellen und spielen." : "Der Host erstellt den Spielplan.",
        view: "matchday",
        host: isHost,
      });
      return true;
    }

    if (digest.open_fixtures > 0) {
      phaseBlocker = `Noch ${digest.open_fixtures} Spiel${digest.open_fixtures === 1 ? "" : "e"} offen.`;
    }

    if (digest.last) {
      const last = digest.last;
      add({
        id: key("result", last.id),
        group: "done",
        kind: "result",
        title: `${last.own_score ?? "-"}:${last.opponent_score ?? "-"} gegen ${last.opponent_name}`,
        reason: `Spieltag ${last.matchday} · Drittel ${last.own_third_points ?? 0}:${last.opponent_third_points ?? 0}`,
        view: "matchday",
      });
    }

    const next = digest.next;
    if (!next) {
      if (digest.open_fixtures > 0) {
        add({ id: key("others"), group: "waiting", kind: "wait", title: "Andere Spiele laufen noch", reason: `${digest.open_fixtures} Begegnungen sind noch nicht beendet.`, view: "matchday" });
      }
      return true;
    }

    ownStepRunning = true;
    const vs = `${next.side === "home" ? "gegen" : "bei"} ${next.opponent_name}`;
    const fixtureKey = (step: string) => key("fixture", next.id, step, next.current_third);

    if (!next.own_locked) {
      const squad = snapshot!.club_overview?.squad;
      const validation = squad
        ? getLineupLockValidation(squad, { implicitDefaultGoalkeeper: shouldUseDefaultGivenKeeper({ lineupPlayers: squad, squadPlayers: squad }) })
        : null;
      if (validation && (validation.hasIncompleteLineup || validation.hasInjuredInLineup)) {
        add({
          id: fixtureKey("lineup-check"),
          group: "now",
          kind: "lineup_check",
          title: "Aufstellung prüfen",
          reason: validation.hasInjuredInLineup
            ? `Ein verletzter Spieler steht in deiner Elf (Spieltag ${next.matchday}, ${vs}).`
            : `${Math.min(11, validation.starterCount + (validation.implicitDefaultGoalkeeper ? 1 : 0))} von 11 Plätzen besetzt (Spieltag ${next.matchday}, ${vs}).`,
          view: "lineup",
        });
      } else {
        add({
          id: fixtureKey("lock"),
          group: "now",
          kind: "lineup_lock",
          title: "Aufstellung bestätigen",
          reason: `Spieltag ${next.matchday}, ${vs}.`,
          view: "matchday",
          anchor: `fixture-${next.id}`,
        });
      }
      return true;
    }

    const ownSecretWeapons = (snapshot!.club_overview?.game_changers ?? []).filter(
      (card) => card.card.category === "secret_weapon" && !card.used_at,
    );

    if (next.opponent_kind === "cpu") {
      if (ownSecretWeapons.length > 0) {
        add({ id: fixtureKey("weapon"), group: "optional", kind: "secret_weapon", title: "Geheimwaffe einsetzen", reason: `${ownSecretWeapons.length} Karte${ownSecretWeapons.length === 1 ? "" : "n"} verfügbar, vor dem Anpfiff.`, view: "matchday", anchor: `fixture-${next.id}` });
      }
      add({
        id: fixtureKey("simulate"),
        group: "now",
        kind: "simulate",
        title: "Spiel simulieren",
        reason: `Bereit ${vs} (Spieltag ${next.matchday}).`,
        view: "matchday",
        anchor: `fixture-${next.id}`,
      });
      return true;
    }

    if (!next.opponent_locked) {
      add({
        id: fixtureKey("wait-lock"),
        group: "waiting",
        kind: "wait",
        title: `Warten auf ${next.opponent_name}`,
        reason: "Deine Aufstellung ist bestätigt, der Gegner stellt noch auf.",
        view: "matchday",
        anchor: `fixture-${next.id}`,
      });
      return true;
    }

    const third = Math.min(3, Math.max(1, next.current_third));
    const talkOpen = isSuperclub2(game.settings) && next.match_state === "in_progress";
    if (!next.own_ready) {
      add({
        id: fixtureKey("third"),
        group: "now",
        kind: "third",
        title: talkOpen ? "Ansprache halten" : next.match_state === "scheduled" ? "Anpfiff freigeben" : `${third}. Drittel freigeben`,
        reason: talkOpen ? `Vor dem letzten Drittel ${vs}. Der Gegner sieht deine Wahl nicht.` : `${third}. Drittel ${vs} · du bist dran.`,
        view: "matchday",
        anchor: `fixture-${next.id}`,
      });
    } else {
      add({
        id: fixtureKey("wait-third"),
        group: "waiting",
        kind: "wait",
        title: `Warten auf ${next.opponent_name}`,
        reason: `${third}. Drittel · du bist bereit, der Gegner noch nicht.`,
        view: "matchday",
        anchor: `fixture-${next.id}`,
      });
    }
    return true;
  }

  function addContinentalTasks() {
    const tournament = snapshot!.continental;
    if (!tournament) return;
    const ownParticipant = tournament.participants.find((p) => p.club_id === ownClub!.id);
    const open = tournament.fixtures.filter((fixture) => fixture.status !== "completed");
    const running = tournament.status !== "completed";
    if (running) phaseBlocker = "Das Turnier läuft noch.";
    // Between two rounds only the host can go on; without this task the cup would stand still.
    if (running && isHost && open.length === 0 && tournament.fixtures.length > 0) {
      add({
        id: key("cup-round", tournament.current_round),
        group: "now",
        kind: "continental",
        title: "Nächste Pokalrunde starten",
        reason: `Das ${getContinentalRoundLabel(tournament.current_round)} ist gespielt.`,
        view: "continental",
        anchor: "status",
        host: true,
      });
    }
    if (!ownParticipant) {
      add({ id: key("cup-out"), group: "waiting", kind: "continental", title: "Turnier ansehen", reason: "Du bist nicht qualifiziert. Das Turnier läuft ohne dich.", view: "continental" });
      return;
    }
    const ownFixture = open.find(
      (fixture) => fixture.home_participant.id === ownParticipant.id || fixture.away_participant.id === ownParticipant.id,
    );
    if (!ownFixture) {
      if (ownParticipant.eliminated_round != null) {
        add({ id: key("cup-out"), group: "done", kind: "continental", title: "Ausgeschieden", reason: `Im ${getContinentalRoundLabel(ownParticipant.eliminated_round)} ausgeschieden.`, view: "continental" });
      } else if (running) {
        // Still in the cup: the phase is not finished before the next match.
        ownStepRunning = true;
        add({ id: key("cup-wait", tournament.current_round), group: "waiting", kind: "continental", title: "Eine Runde weiter", reason: "Der Host startet die nächste Pokalrunde, sobald alle Spiele fertig sind.", view: "continental" });
      }
      return;
    }
    const home = ownFixture.home_participant.id === ownParticipant.id;
    const locked = home ? ownFixture.home_lineup_locked : ownFixture.away_lineup_locked;
    const opponent = home ? ownFixture.away_participant : ownFixture.home_participant;
    const opponentLocked = home ? ownFixture.away_lineup_locked : ownFixture.home_lineup_locked;
    const shootout = getPublicShootout(ownFixture.partial_result);
    if (shootout) {
      const chosen = home ? shootout.home_ready : shootout.away_ready;
      if (chosen) ownStepRunning = true;
      add({
        id: key("cup", ownFixture.id, chosen ? "shootout-wait" : "shootout"),
        group: chosen ? "waiting" : "now",
        kind: "continental",
        title: chosen ? `Warten auf ${opponent.display_name}` : "Elfmeterschießen: Ecken wählen",
        reason: chosen ? "Der Gegner wählt noch seine Ecken für das Elfmeterschießen." : `Unentschieden gegen ${opponent.display_name}. Jetzt entscheiden die Elfmeter.`,
        view: "continental",
        anchor: "match",
      });
      return;
    }
    if (locked && !opponentLocked) {
      ownStepRunning = true;
      add({ id: key("cup", ownFixture.id, "wait"), group: "waiting", kind: "continental", title: `Warten auf ${opponent.display_name}`, reason: "Der Gegner muss seine Aufstellung noch bestätigen.", view: "continental" });
      return;
    }
    add({
      id: key("cup", ownFixture.id, locked ? "play" : "lock"),
      group: "now",
      kind: "continental",
      title: locked ? "Pokalspiel spielen" : "Pokal-Aufstellung bestätigen",
      reason: `${getContinentalRoundLabel(ownFixture.round)} gegen ${opponent.display_name}.`,
      view: "continental",
    });
  }
}

function finish(tasks: ManagerTask[], state: ManagerTasksState, waitingFor: string[], progress: string): ManagerTasks {
  const sorted = tasks
    .map((task, index) => ({ task, index }))
    .sort(
      (a, b) =>
        GROUP_ORDER[a.task.group] - GROUP_ORDER[b.task.group] ||
        KIND_ORDER[a.task.kind] - KIND_ORDER[b.task.kind] ||
        a.index - b.index,
    )
    .map(({ task }) => task);
  const now = sorted.filter((task) => task.group === "now");
  const primary = now[0] ?? sorted.find((task) => task.group === "waiting") ?? null;
  return {
    state,
    tasks: sorted,
    primary,
    openCount: now.length,
    waitingFor,
    progress,
  };
}
