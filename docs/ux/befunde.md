# Befunde aus dem lokalen Spieltest

Chrome, 1280 × 850 und 375 × 812 mit Touch-Emulation. Die Bilder zeigen den damaligen Stand, teilweise als Ausschnitt. Die zwei Testspiele sind inzwischen fortgeschritten. Der ursprüngliche Test bewertete die Bedienbarkeit mit 6,5/10. Die Prioritäten richten sich nach dem Einfluss auf den Spielfluss.

| ID | Ort und Gerät | Beobachtung → prüfbares Ziel | Paket |
|---|---|---|---|
| 01 | [Spieltag](belege/spieltag.png) und [Popup](belege/ereignis.png), mobil | Dokument 455 statt 375 px. „Alle gelesen“ funktionierte erst links. Gesamte Schaltfläche erreichbar, keine seitliche Verschiebung. | C/D |
| 02 | [Aufstellung](belege/aufstellung.png), mobil | Karten überdecken Namen, Sterne und Torwart. Freie Plätze und alle Spieler klar zuordnen können. | C |
| 03 | [Transfermarkt](belege/transfer.png), Desktop | Geldspalten laufen ineinander, „TRAN…“, „SCOU…“ und Namen auf Karten verstümmelt. Alle Beträge eindeutig beschriftet. | F |
| 04 | [Vereinsgelände](belege/stadion.png), Desktop | Stadionpreise überlagern Nachbarstufen. Stufen und Vereinsfarben kaum lesbar. Beträge ohne Kollisionen und mit Kontrast. | F |
| 05 | [Dashboard im Draft](belege/draft-start.png), Desktop | Hilfe zur Saisonpause, unterschiedliche Bereitschaftszähler. Zum Pick führen und die Bezugsgröße jedes Zählers erklären. | A/B |
| 06 | [Hilfe](belege/hilfe.png), mobil | Hilfetext, Spielinformationen und mehrere Hinweise belegen fast den gesamten Einstieg. Aktuelle Aktion zuerst. | B |
| 07 | [Auswahl](belege/auswahl.png), beide | Nach „Später“ kam dieselbe Entscheidung bei weiterer Navigation wieder. Zurückstellung je Entscheidung behalten. | D |
| 08 | [Ereignistext](belege/status.png), beide | Technischer Status „Pending: current_offseason“ und Folge von zehn Popups. Verständliche Wirkung und kompakte Nachrichtenliste. | D/G |
| 09 | [Entwurf](belege/entwurf.png), Desktop | Gespeichert 0/11 und Vorschau 11/11 im selben Ablauf. Genau einen aktiven Zähler samt Speicherstatus zeigen. | C |
| 10 | [Spieltag](belege/rueckblick.png), beide | „Die Saison wartet auf dich“ und mehrere „Fertig“-Bedeutungen. Mobile Seite ca. 6.116 px lang. Eigenes aktuelles Spiel und Verb mit Objekt zuerst. | A/C |
| 11 | [Tabelle](belege/tabelle.png), mobil | Managerwertung und Liga benötigen intern rund 403 und 443 px zusätzliche Breite. Rang, Club und Punkte direkt lesbar machen. | F |
| 12 | [Kader](belege/kader.png), beide | Lange Rollenbezeichnungen werden gekürzt. In Details komplett zeigen. Statistik darf die Spieler nicht verdrängen. | F |
| 13 | [Prestige](belege/prestige.png), mobil | „100000“ ist schwer zu erfassen. Dynamischen Zielwert und Beträge mit deutscher Gruppierung zeigen. | F |
| 14 | [Hall of Fame](belege/ehrenhalle.png), mobil | „Top 0 Einträge“ vor leerer Liste. Eine Erklärung reicht. | F |
| 15 | [Menü](belege/menue.png), mobil | Testleiste liegt über Deadline Day. Entwicklungsmodus separat abnehmen. | D |
| 16 | Kader, Vereinsgelände, Transfermarkt, Prestige, mobil | Horizontale Abschnittsnavigation, beim Markt bis zu 843 px zusätzlicher Inhalt. Auch das letzte Ziel muss erkennbar erreichbar sein. Kader ca. 7.055 px, Gelände 7.771 px, Markt 11.064 px hoch. Hauptinhalt durch Bereichswahl schneller erreichbar machen. | B/F |

## Textabnahme

| Bisher | Zieltext oder Regel |
|---|---|
| Die Saison wartet auf dich. | Zum Beispiel „Bestätige deine Aufstellung gegen Northbridge City.“ |
| Fertig | Je nach Kontext „Draft abschließen“, „Saisonpause abschließen“, „Beendet“ oder „Bereit für das nächste Drittel“ |
| Nächste Phase | Ziel benennen, etwa „Deadline Day starten“. Blockiergrund sichtbar statt nur als Tooltip |
| Aufstellung locken / locked | Aufstellung bestätigen / bestätigt |
| Locke dein Lineup | Bestätige deine Aufstellung |
| Du bist in diesem Fixture Zuschauer. | Du siehst bei diesem Spiel zu. |
| CPU-Aufstellungen werden stabil am Fixture gespeichert. | Aus Spieleransicht entfernen. Nur relevante Folgen erklären |
| dein Start-XI / 1 Picks | deine Startelf / 1 Pick |
| Pending: current_offseason | Tatsächlichen Effekt erklären, z. B. „Gilt in dieser Saisonpause“. Alte Ereignisse bei der Darstellung übersetzen, keine historischen Daten überschreiben |
| schiesst / massgeblich | schießt / maßgeblich bei deutscher Standardschreibung |
| Settings / Room / Match simulieren | Einstellungen / Spielcode / Spiel simulieren |
| 100000 Prestige | 100.000 Prestige |

Echte Umlaute beibehalten. Einheitliche Begriffe für Saisonpause, Spieltag und Drittel. Produktbegriffe „Game Changer“, „Deadline Day“ und „Hall of Fame“ können bleiben. GK/TW, DEF, MID und ATT beim ersten Auftreten erklären. Keine Regelwirkung aus bloßen technischen Feldnamen ableiten.

## Ausgangsstand und Testgrenzen

- VWN-76 war nach 32 Picks mit je 16 Spielern am Draftende. „Beste Elf“, manueller Tausch per Klick und Speicherung nach Reload funktionierten. Kein erneuter frischer Draft ohne passenden Teststand.
- KSA-77 stand nach zwei Manager-gegen-CPU-Spielen an Spieltag 4 der Saison 11. Die Entscheidung „Steuerhinterziehung“ wurde mit vier Sternen aufgelöst. Die Aufstellung muss nach dem Folgeereignis erneut geprüft werden. Keine offene Entlassung voraussetzen.
- PvP in Dritteln, Deadline Day, Saisonwechsel, Cup und ein echtes Mobilgerät sind zusätzliche Abnahmeszenarien. Sie wurden im Ausgangstest nicht vollständig durchgespielt.
- Erste sichtbare Inhalte ca. 336–376 ms, Ladeereignis ca. 700–809 ms bei lokalen Stichproben. Keine beobachteten HTTP- oder JavaScript-Fehler. Warnungen zu Clerk-Entwicklungsschlüsseln und Next.js mit smooth scrolling. Keine Produktionsprognose. Keine Auth-Änderung für diese Warnungen.

