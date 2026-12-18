import { customType } from "drizzle-orm/pg-core";

/**
 * `timestamp with time zone` read and written as an ISO-8601 string
 * ("2026-06-28T21:24:41.757Z"), the format the app got from supabase-js.
 * Drizzle's own string mode returns Postgres' text format instead
 * ("2026-06-28 21:24:41.757+00"), which the existing code does not expect.
 */
export const timestamptz = customType<{ data: string; driverData: string | Date }>({
  dataType() {
    return "timestamp with time zone";
  },
  fromDriver(value) {
    return (value instanceof Date ? value : new Date(value)).toISOString();
  },
  toDriver(value) {
    return value;
  },
});
