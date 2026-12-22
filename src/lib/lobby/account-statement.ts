/** Turns the bookings of a club into short German lines for the account statement. */
export type BookingRow = { id: string; amount: number; reason: string; metadata: unknown; created_at: string };

const REASON_LABELS: Record<string, string> = {
  season_finance: "Saisonabrechnung",
  player_sale: "Spielerverkauf",
  player_release: "Spieler abgegeben",
  manager_transfer: "Transfer mit einem Manager",
  scouting_purchase: "Spieler aus dem Scouting",
  deadline_purchase: "Kauf am Deadline Day",
  continental_cup_prize: "Prämie Continental Cup",
  last_place_bonus: "Comeback-Bonus",
  season_sponsor: "Saisonsponsor",
  contract_renewal: "Vertragsverlängerung",
  contract_signing: "Vertragspoker gewonnen",
  contract_compensation: "Ablöse aus dem Vertragspoker",
  scouting_order: "Scouting-Auftrag",
  sponsor_reward: "Sponsorenprämie",
  staff_hire: "Personal verpflichtet",
  staff_recruit: "Personalsuche",
  investment: "Investition",
  game_changer: "Ereigniskarte",
};

const ACTION_LABELS: Record<string, string> = {
  training: "Trainingsgelände",
  scouting: "Scouting",
  stadium: "Stadion",
  staff: "Personal",
  medical: "Medizin-Zentrum",
  analytics: "Analyse-Zentrum",
  youth_academy: "Nachwuchsleistungszentrum",
  construction_yard: "Bauhof",
};

export function getBookingLabel(reason: string) {
  if (REASON_LABELS[reason]) return REASON_LABELS[reason];
  if (reason.startsWith("investment")) return "Investition";
  if (reason.startsWith("sponsor")) return "Sponsoring";
  if (reason.startsWith("game_changer") || reason.startsWith("gc_")) return "Ereigniskarte";
  if (reason.startsWith("staff")) return "Personal";
  return "Buchung";
}

/** The real change of the balance: older season bookings store a loss as 0 and the net in the details. */
export function getBookingAmount(row: Pick<BookingRow, "amount" | "reason" | "metadata">) {
  const net = (row.metadata as { net?: unknown } | null)?.net;
  return row.reason === "season_finance" && typeof net === "number" ? net : Number(row.amount);
}

export function getBookingDetail(row: Pick<BookingRow, "metadata">, playerNames: Map<string, string>) {
  const data = (row.metadata ?? {}) as Record<string, unknown>;
  const playerId = data.target_player_id ?? data.player_id;
  if (typeof playerId === "string" && playerNames.has(playerId)) return playerNames.get(playerId)!;
  if (typeof data.sponsor === "string") return data.sponsor;
  if (typeof data.action === "string") return ACTION_LABELS[data.action] ?? null;
  return null;
}
