# Datenbank (Neon Postgres + Drizzle)

Das Spiel zieht von Supabase auf **Neon** um. Die Anmeldung bleibt bei Clerk.

## Aufbau
- `src/db/schema.ts`, `src/db/relations.ts`: Drizzle-Schema (Quelle der Wahrheit)
- `src/db/client.ts`: Datenbankzugriff für Server-Code (`getDb()`)
- `src/db/game-tx.ts`: `withGameTx`, `adjustClubMoney`, `appendGameEvent`. Jede Spielaktion läuft in einer Transaktion mit Sperre auf das Spiel.
- `drizzle/`: Migrationen. `0000_baseline` enthält Tabellen, `0001_functions_and_triggers` die SQL-Funktionen und Trigger.
- `db/seed/catalog.json`: Stammdaten (Club-Vorlagen, CPU-Teams, Karten, Sponsoren, Staff, Spieler)

## Befehle
| Befehl | Zweck |
|---|---|
| `neon checkout <branch>` | Auf einen Neon-Branch wechseln (schreibt `.env.local`) |
| `npm run db:migrate` | Migrationen auf den aktuellen Branch anwenden |
| `npm run db:seed` | Stammdaten laden (wiederholbar, verweigert `production`) |
| `npm run db:generate` | Neue Migration aus Änderungen an `schema.ts` erzeugen |
| `npm run test:db` | Integrationstests gegen den aktuellen Branch |
| `npm run db:check` | Prüft, ob alle Tabellen und Spalten aus dem Code existieren |

## Herkunft des Ausgangsschemas
Erzeugt mit `scripts/db/replay-legacy-sql.ts`: Es spielt die alten Dateien aus `supabase/` in Git-Reihenfolge ein. Danach entfernt `scripts/db/strip-supabase.sql` alles Supabase-Spezifische (Policies, Rollen, Realtime, alte RPCs, Prototyp-Tabellen). Zum Schluss liest Drizzle das Ergebnis ein. Änderungen, die es nur in der alten Datenbank gab, stehen in `scripts/db/legacy-drift.sql`.

Der Spielerkatalog ist unvollständig (184 Spieler). Der vollständige Katalog lag nur in der alten Supabase-Datenbank.
