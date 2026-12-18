import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as relations from "./relations";
import * as schema from "./schema";

/**
 * Database access for server code (Server Actions, Route Handlers, Server Components).
 *
 * Uses Neon's WebSocket driver, because the HTTP driver cannot run interactive
 * transactions, and every game mutation runs in one (see `withGameTx`).
 * The pool lives for the lifetime of the server instance; on Vercel Fluid
 * Compute instances are reused across requests.
 *
 * Deliberately no `import "server-only"`: game logic in src/lib imports this
 * module and is also loaded by the unit tests (plain Node), where that guard
 * throws. Nothing here works in a browser anyway (WebSocket pool, no public env).
 */

neonConfig.webSocketConstructor = ws;

const fullSchema = { ...schema, ...relations };

export type Database = NeonDatabase<typeof fullSchema>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Anything queries can run on: the pool or an open transaction. */
export type Queryable = Database | Tx;

const globalForDb = globalThis as unknown as { superclubPool?: Pool; superclubDb?: Database };

function createDb(): Database {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL fehlt. Lege sie in .env.local bzw. in den Vercel-Umgebungsvariablen an.");
  }
  const pool = globalForDb.superclubPool ?? new Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000 });
  globalForDb.superclubPool = pool;
  return drizzle({ client: pool, schema: fullSchema, casing: "snake_case" });
}

/** Lazily created so that importing this module never needs env vars (e.g. at build time). */
export function getDb(): Database {
  if (!globalForDb.superclubDb) {
    globalForDb.superclubDb = createDb();
  }
  return globalForDb.superclubDb;
}

export { schema };
