import { and, eq, sql } from "drizzle-orm";
import type { Database, Queryable, Tx } from "./client";
import { clubs, games, transactions } from "./schema";

/**
 * Building blocks for game mutations.
 *
 * Every action that changes a savegame runs inside `withGameTx`: one database
 * transaction that first locks the game's row. Two actions on the same game
 * therefore run one after the other instead of at the same time, which rules
 * out lost money updates, a fixture resolved twice or a season end processed
 * twice. If anything throws, nothing of the action is saved.
 *
 * These helpers take the database as a parameter (instead of importing the
 * server-only client) so integration tests can run them directly.
 */

export class GameNotFoundError extends Error {
  constructor(gameId: string) {
    super(`Spiel ${gameId} nicht gefunden.`);
    this.name = "GameNotFoundError";
  }
}

export class InsufficientFundsError extends Error {
  constructor(
    readonly clubId: string,
    readonly delta: number,
  ) {
    super("Nicht genug Geld fuer diese Aktion.");
    this.name = "InsufficientFundsError";
  }
}

export type GameTxContext = {
  /** Runs after a successful commit, e.g. sending live updates. Never runs on rollback. */
  afterCommit: (callback: () => void | Promise<void>) => void;
};

export async function withGameTx<T>(
  db: Database,
  gameId: string,
  fn: (tx: Tx, ctx: GameTxContext) => Promise<T>,
): Promise<T> {
  const callbacks: Array<() => void | Promise<void>> = [];
  const result = await db.transaction(async (tx) => {
    const locked = await tx.select({ id: games.id }).from(games).where(eq(games.id, gameId)).for("update");
    if (locked.length === 0) {
      throw new GameNotFoundError(gameId);
    }
    return fn(tx, { afterCommit: (callback) => callbacks.push(callback) });
  });

  for (const callback of callbacks) {
    try {
      await callback();
    } catch (error) {
      // The game state is already saved; a failed side effect (e.g. a live
      // update) must not turn the action into an error for the player.
      console.error("[withGameTx] afterCommit failed", error);
    }
  }
  return result;
}

/**
 * Changes a club's money in one statement and books it in `transactions`.
 * Throws InsufficientFundsError instead of going below zero, unless allowed.
 */
export async function adjustClubMoney(
  tx: Queryable,
  params: {
    gameId: string;
    clubId: string;
    delta: number;
    reason: string;
    metadata?: Record<string, unknown>;
    allowNegative?: boolean;
  },
): Promise<number> {
  const { gameId, clubId, delta, reason, metadata = {}, allowNegative = false } = params;
  if (!Number.isFinite(delta) || !Number.isInteger(delta)) {
    throw new Error(`Ungueltiger Geldbetrag: ${delta}`);
  }

  const conditions = [eq(clubs.id, clubId), eq(clubs.game_id, gameId)];
  if (!allowNegative && delta < 0) {
    conditions.push(sql`${clubs.money} + ${delta} >= 0`);
  }

  const updated = await tx
    .update(clubs)
    .set({ money: sql`${clubs.money} + ${delta}` })
    .where(and(...conditions))
    .returning({ money: clubs.money });

  if (updated.length === 0) {
    const exists = await tx.select({ id: clubs.id }).from(clubs).where(and(eq(clubs.id, clubId), eq(clubs.game_id, gameId)));
    if (exists.length === 0) {
      throw new Error(`Club ${clubId} gehoert nicht zu Spiel ${gameId}.`);
    }
    throw new InsufficientFundsError(clubId, delta);
  }

  await tx.insert(transactions).values({ game_id: gameId, club_id: clubId, amount: delta, reason, metadata });
  return Number(updated[0].money);
}

export type GameEventRow = {
  id: string;
  game_id: string;
  seq: number;
  type: string;
  actor_clerk_user_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
};

/** Appends a live event with the next per-game sequence number (SQL function append_game_event). */
export async function appendGameEvent(
  tx: Queryable,
  params: { gameId: string; type: string; actorClerkUserId?: string | null; payload?: Record<string, unknown> },
): Promise<GameEventRow> {
  const result = await tx.execute<GameEventRow>(
    sql`select * from public.append_game_event(${params.gameId}::uuid, ${params.type}, ${params.actorClerkUserId ?? null}, ${JSON.stringify(params.payload ?? {})}::jsonb)`,
  );
  const row = result.rows[0];
  return { ...row, seq: Number(row.seq) };
}
