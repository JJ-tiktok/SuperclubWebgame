import { asc, eq } from "drizzle-orm";
import type { Queryable } from "@/db/client";
import { clubStaff, staffCards } from "@/db/schema";

export type StaffEffect = Record<string, unknown>;

/** All effects of the club's hired staff, in hiring order. */
export async function loadClubStaffEffects(db: Queryable, clubId: string): Promise<StaffEffect[]> {
  const rows = await db
    .select({ effects: staffCards.effects })
    .from(clubStaff)
    .innerJoin(staffCards, eq(staffCards.id, clubStaff.staff_card_id))
    .where(eq(clubStaff.club_id, clubId))
    .orderBy(asc(clubStaff.hired_at), asc(clubStaff.id));
  return rows.flatMap((row) => (Array.isArray(row.effects) ? (row.effects as StaffEffect[]) : []));
}
