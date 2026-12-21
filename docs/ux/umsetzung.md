# Superclub · Umsetzung des UX-Redesigns

Stand: 21.12.2026 · Branch `migration/neon` · Basis 715ae30 · noch nicht committet.

Grundlage: [README.md](README.md), [befunde.md](befunde.md), [spieltag.html](spieltag.html).

Unverändert geblieben:
- Spielregeln und DB-Schema
- Serverrechte und Server Actions
- Realtime

Es gibt keine automatischen Picks, Gebote, Entlassungen oder Phasenwechsel.

## Status je Arbeitspaket

| Paket | Status | Kern |
|---|---|---|
| A · „Was ist offen?“ | **bestanden** | `src/lib/lobby/manager-tasks.ts` liefert eine gemeinsame Aufgabenliste für alle Ansichten (Pflicht, optional, erledigt, Warten auf, Blockiergrund). „Du bist dran“, Navigation und Startseite lesen alle daraus. |
| B · Dashboard und Navigation | **bestanden** | Neuer Kopf, neue Navigation mit Badges und ein „Nächster Schritt“-Block mit genau einer Hauptaktion. Weitere Teile: „Deine Runde“ (n von m fertig), Checkliste der Saisonpause, Hilfe ans Seitenende. |
| C · Aufstellung und Spieltag | **bestanden** | Tippen zum Tauschen, Rückgängig und kompakte Karten. Es gibt genau einen Zähler mit Speicherstatus, „bestätigen“ statt „locken“ und zuerst das eigene Spiel. |
| D · Entscheidungen und Meldungen | **bestanden** | „Später“ bleibt je Entscheidung gespeichert (pro Spiel und Nutzer). Weitere Teile siehe unten. |
| E · Draft, Saisonpause, Deadline Day | **bestanden** | Draft-Status mit Pick-Zählern und Positionsbedarf. Gebotsbox mit Validierung. Neuer Aufgabentyp „Transfermarkt vorbereiten“. Anker direkt zur Auslage bzw. Auktion. |
| F · Gestaltung und weitere Ansichten | **bestanden** | Lesbare Vereinsfarben (Kontrast ≥ 4,5), Tabelle mit fester Spalte und Prestige mit eigenem Stand. Weitere Ansichten siehe unten. |
| G · Abnahme | **teilweise offen** | Technische Prüfungen bestanden. Der Nutzertest mit drei Personen steht noch aus. Einige Zustände waren ohne Testdaten nicht erreichbar. |

### D im Detail

- Die erste offene Entscheidung öffnet sich automatisch; aus der Aufgabenliste öffnet sich genau die gewählte.
- Zurückgestellte Entscheidungen erscheinen als Erinnerung am unteren Rand.
- Der Dialog nutzt natives `<dialog>`: Escape wirkt wie „Später“, und der Fokus kehrt zurück.
- Entlassen braucht einen Bestätigungsschritt, der Folgen und Sterne nennt.
- Meldungen warten, solange eine Entscheidung offen ist.

### F im Detail

- **Kader:** Filter, Spieler zuerst und Statistik eingeklappt.
- **Vereinsgelände:** Stufen ohne Überlagerung.
- **Transfermarkt:** Bereiche mit Zählern und beschriftete Geldzeilen. Kosten stehen direkt auf dem Knopf.
- **Hall of Fame:** Erklärungen statt „Top 0“.

## Vorher und Nachher

| Befund | Vorher | Nachher |
|---|---|---|
| 01 Spieltag/Popup mobil 455 px | [spieltag](belege/spieltag.png), [ereignis](belege/ereignis.png) | Alle Ansichten 320 px und 375 px ohne seitliche Verschiebung (gemessen, siehe Tests) |
| 03 Transfermarkt Geldspalten | [transfer](belege/transfer.png) | [mobil 375](nachher/transfer-375.jpg), [Desktop](nachher/transfer-desktop.jpg) |
| 05/06 Einstieg und Hilfe | [draft-start](belege/draft-start.png), [hilfe](belege/hilfe.png) | [Start 320](nachher/start-320.jpg), [Start Desktop](nachher/start-desktop.jpg) |
| Deadline Day | – | [Desktop](nachher/deadline-desktop.jpg) |

Weitere Zwischenbilder aus dem Browsertest liegen im Sitzungsprotokoll. Sie wurden nicht alle übernommen.

## Befundliste

| # | Ergebnis |
|---|---|
| 01 | Behoben. Dokumentbreite gleich Sichtbreite in allen Hauptansichten bei 320, 375 und 1280 px. Bei 320 px ist das Dashboard jetzt behoben (vorher 322). |
| 02 | Behoben. Kompakte Karten, Namen und Sterne sichtbar, freie Plätze beschriftet. |
| 03 | Behoben. Pro Spieler eine Darstellung (auf dem Handy ohne Mini-Karte). Beschriftete Zeilen: Kaufpreis, Transferwert, Erlös, Gewinn. |
| 04 | Behoben. Stufenraster zweispaltig, „Stufe n von 4“, Kosten fett. |
| 05 | Behoben. Der Draft führt zum Pick, und jeder Zähler nennt seine Bezugsgröße. |
| 06 | Behoben. Die aktuelle Aktion steht zuerst; Hilfe liegt eingeklappt am Seitenende. |
| 07 | Behoben. „Später“ übersteht Navigation und Neuladen. |
| 08 | Behoben. „Pending: …“ wird in der Anzeige übersetzt (gespeicherte Daten bleiben unverändert), und Meldungen erscheinen als kompakte Liste. Den Fall mit zwei oder mehr gleichzeitigen Meldungen habe ich mangels Testdaten nicht im Browser geprüft. |
| 09 | Behoben. Ein Zähler mit Speicherstatus. |
| 10 | Behoben. „Verb + Objekt“ als Hauptaktion, und das eigene Spiel steht zuerst. |
| 11 | Behoben. Feste erste Spalte mit Rang, Club und „Du“; Punkte direkt dahinter. |
| 12 | Behoben. Voller Name auf dem Handy, Statistik eingeklappt. |
| 13 | Behoben. Deutsche Gruppierung (100.000) und eigener Stand mit Fortschritt. |
| 14 | Behoben. |
| 15 | Behoben. Die Testleiste ist eine kleine einklappbare Marke und verdeckt keine Aktionen mehr. |
| 16 | Behoben für den Transfermarkt (Bereichsleiste, die Ziele umbricht bzw. scrollt) und den Kader (Filter). Die Seitenlänge ist durch das Einklappen der Statistik und Hilfe kürzer; neu gemessen habe ich sie nicht. |

**Textabnahme:** Folgende Texte sind vereinheitlicht:
- „Saisonpause“ statt Off-Season/Offseason
- „bestätigen“ statt locken/gelockt
- „Du siehst bei diesem Spiel zu.“
- schießt, maßgeblich, abschließen, außer, groß
- Hauptaktionen als Verb mit Ziel, etwa „Deadline Day starten“ oder „Transfermarkt vorbereiten“

Technische Bezeichner im Code blieben unverändert.

## Tests

| Prüfung | Ergebnis |
|---|---|
| `npm test` | 416 bestanden, 0 fehlgeschlagen (vorher 385; neu sind die Aufgaben- und Turn-Attention-Fälle) |
| `npm run test:db` | 47 bestanden |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint .` | ohne Befund |
| `npm run build` | erfolgreich |
| Browser 320 × 700 | Breite gemessen in Start, Spieltag, Aufstellung, Kader, Gelände, Transfer, Tabelle, Prestige, Hall of Fame, Einstellungen, Draft und Deadline: überall gleich der Sichtbreite |
| Browser 375 × 812 | Alle Abläufe aus D und E durchgespielt: Entscheidung, Später, Entlassen bestätigen, Draft, Saisonpause, Ausbau, Scouting, Markt vorbereiten, Bieten und Passen. Dazu der Rollenwechsel zwischen zwei Managern. |
| Browser 1280 × 850 | Start, Draft-Ansicht nach dem Draft, Deadline Day und Transfermarkt ohne Kollision, keine neuen Konsolenfehler |

Bei den Tests mit zwei Managern liefen getrennte Testnutzer im lokalen Testmodus. Der Zustand „1 von 2 fertig“ aktualisierte sich per Realtime.

## Technische Änderung mit Wirkung auf die Ladezeit

`shouldLoadClubOverviewForView` lädt die Vereinsübersicht jetzt in jeder Ansicht. Die gemeinsame Aufgabenliste braucht Kader und offene Entscheidungen überall, sonst zeigte die Tabelle eine falsche Aufgabenzahl. Das ist eine zusätzliche Abfrage innerhalb des vorhandenen Snapshots, keine Abfrage pro Badge. Personal und andere schwere Teile bleiben in leichten Ansichten ausgeschaltet. Einen systematischen Ladezeitvergleich vorher/nachher habe ich nicht gemacht.

## Offen und bekannte Grenzen

1. **Nutzertest** mit drei unvorbereiteten Personen und den drei Fragen aus README G.6 steht aus.
2. **Nicht im Browser geprüft**, weil keine Testdaten vorlagen:
   - Europapokal (Continental)
   - Spielende
   - Meldungsliste mit zwei oder mehr Einträgen

   Diese wurden nur im Code geprüft, die Texte sind angepasst.
3. **768, 1440 px und 200 % Zoom** wurden nicht einzeln vermessen. Die Layouts nutzen dieselben Umbrüche wie 375 und 1280.
4. Die Next.js-Entwickleranzeige überdeckt lokal die Navigation unten links. Das betrifft nur den Dev-Server.
5. **Testdaten:**
   - Im lokalen Testspiel KSA-77 liegen zwei absichtlich eingefügte offene Entscheidungen für Golden Meadow United (Steuerhinterziehung, Taktiktafel-Moment).
   - Das Testspiel VWN-76 steht im Deadline Day, laufende Auktion Piotr Dybala.

   Beides liegt in der Entwicklungsdatenbank, nicht in Produktion.
