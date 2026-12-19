/** Chat: only members can post; messages arrive in the snapshot list and as a live event. */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import * as schema from "../../src/db/schema";
import { loadChatMessages, postChatMessage } from "../../src/lib/lobby/chat-server";
import { createLobbyGame } from "../../src/lib/lobby/lobby-server";
import { DEFAULT_LOBBY_SETTINGS } from "../../src/lib/lobby/rules";
import { openTestDb } from "./_db";

const { db, pool } = openTestDb();
const createdGameIds: string[] = [];

describe("game chat", () => {
  after(async () => {
    if (createdGameIds.length) await db.delete(schema.games).where(inArray(schema.games.id, createdGameIds));
    await pool.end();
  });

  it("Mitglieder schreiben, Fremde nicht", async () => {
    const userId = "chat-user";
    const game = await createLobbyGame(db, {
      user: { userId, displayName: userId, imageUrl: null },
      settings: DEFAULT_LOBBY_SETTINGS,
      clubSelection: { kind: "custom", club_name: "Chat FC", club_color: "#113355" },
    });
    createdGameIds.push(game.id);

    const posted = await postChatMessage(db, { gameId: game.id, userId, body: "  Anstoß!   🔥 " });
    assert.equal(posted.ok, true);
    assert.equal(posted.ok && posted.message.body, "Anstoß! 🔥");

    const stranger = await postChatMessage(db, { gameId: game.id, userId: "someone-else", body: "hi" });
    assert.equal(stranger.ok, false);
    assert.equal((await postChatMessage(db, { gameId: game.id, userId, body: "   " })).ok, false);

    const messages = await loadChatMessages(db, game.id);
    assert.deepEqual(messages.map((m) => m.body), ["Anstoß! 🔥"]);

    const events = await db
      .select({ type: schema.gameEvents.type })
      .from(schema.gameEvents)
      .where(and(eq(schema.gameEvents.game_id, game.id), eq(schema.gameEvents.type, "CHAT_MESSAGE_POSTED")));
    assert.equal(events.length, 1);
  });
});
