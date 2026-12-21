# Superclub · Umsetzungsauftrag für Claude Code

**Ziel** · Wer nach einer Pause zurückkommt, erkennt in fünf Sekunden die Phase, die eigene Aufgabe und den nächsten Klick. Wer gerade nichts tun kann, sieht auf wen und warum gewartet wird. Die anderen Manager erkennen ihren eigenen Stand unabhängig davon.

**Einstieg** · Lies zuerst `CLAUDE.md`, `AGENTS.md` und die für deine Änderungen einschlägigen lokalen Next.js-Guides. Öffne [die interaktive Gestaltungsvorlage](spieltag.html) lokal im Browser und vergleiche [die Befunde](befunde.md). Die Vorlage arbeitet mit Beispieldaten. Die folgenden Regeln und die tatsächlichen Serverrechte haben Vorrang. Alle Dateipfade unter „Oberfläche“ sind relativ zu `src/components/game/`.

## Reihenfolge und Umfang

1. **P0 · Orientierung** – A und B gemeinsam liefern. Der erste durchgängige Fall führt vom Dashboard über die Aufstellung zur eigenen Begegnung und anschließend zum Ergebnis oder zum Wartestatus.
2. **P0 · Bedienbarkeit** – C und D. Mobile Blockaden und Ereignisse beheben. Dann denselben Ablauf auf 375 px abnehmen.
3. **P1 · Übrige Phasen** – E und F. Alle Hauptansichten und Sonderphasen einbinden. Preisinformationen und Kontraste zuerst.
4. **P2 · Feinschliff** – G. Texte, Fokusführung, Abstände und Messungen über alle Ansichten prüfen. Barrierefreiheit bereits in A–F mitbauen.

Arbeite paketweise mit kleinen überprüfbaren Änderungen. Liefere pro Paket geänderte Dateien, Testresultate, Vorher/Nachher-Bilder und Restpunkte. Kein neues UI-Framework, keine Änderung an Spielregeln, Datenbankschema, Rechten, Wertungen oder Authentifizierung für dieses Redesign. Existierende Server Actions und Realtime-Aktualisierung erhalten. Keine neuen Store-Kopien des Spielstands. Fehlende Informationen als Datenlücke benennen. Keine automatischen Picks, Gebote, Entlassungen oder Phasenwechsel.

## A · Eine gemeinsame Antwort auf „Was ist offen?“

**Einstieg im Code** · `src/lib/lobby/turn-attention.ts` erzeugt bislang oft nur einen Phasentext. In `game-dashboard.tsx` berechnen `OffSeasonChecklist`, Kopf und Dashboard verschiedene Zähler. `FixtureCard` in `views/matchday-view.tsx` kennt die tatsächlichen Spielaktionen. Erst diese Regeln zusammenführen, dann die Oberfläche umstellen.

- Eine reine, separat getestete Funktion in `src/lib/lobby/manager-tasks.ts` aus dem zusammengeführten `LobbySnapshot` und der Nutzer-ID ableiten. Kein Netzwerkzugriff. Bestehende Prüfungen extrahieren und gemeinsam verwenden. Lokale ungespeicherte Änderungen bleiben in der Aufstellung.
- Ausgabe je Eintrag mit stabiler ID, Zielclub, Kategorie, Titel als Verb + Objekt, kurzer Begründung, Zielansicht und ggf. Abschnitt/Entscheidungs-ID, Zustand und erlaubter Aktion. Identität z. B. aus Spiel, Club, Saison, Phase, Begegnung, Drittel und Aktion. Keine Namen als Schlüssel.
- Gruppen **Jetzt nötig**, **Optional**, **Warten**, **Erledigt**. Der Zähler „Offen“ zählt nur eigene, jetzt ausführbare Pflichtaufgaben, einmal je ID. Keine ungelesenen Nachrichten, optionalen Boni, fremden Züge oder künftigen Schritte mitzählen. Ein echter Blocker überschreibt den von ihm verhinderten Schritt. Fehlende Daten bedeuten „Spielstand wird geladen“, niemals „Alles erledigt“.
- Reihenfolge bei Konkurrenz nach tatsächlicher Spielbarkeit wählen. Eine nötige Voraussetzung zuerst, dann eigener laufender Gebots- oder Draftzug, eigene Entscheidungen, aktuelle Spielaktion, Phasenabschluss. Host-Aktionen gesondert kennzeichnen. Optionales darf sichtbar bleiben, ohne den Abschluss künstlich zu sperren. Bei mehreren eigenen Aufgaben eine hervorheben und den Rest hinter „Alle Aufgaben (n)“ zeigen.
- `getTurnAttention`, `turn-attention-alert.tsx`, Dashboard, Navigationszähler und Detailansichten beziehen sich auf dieselbe Ableitung. Bestehende Tonpräferenz respektieren. Ein Ton je neuer, relevanter Aufgabe, kein Ton bei identischer Wiederholung, Navigation oder Hydrierung. Auch neue Drittel derselben Begegnung erkennen.
- `game-store.ts`, `game-realtime-bridge.tsx` und `snapshot-freshness.ts` auf veraltete Zustände testen. Nur Aufgaben des aktiven Managers zeigen. Bei Clubwechsel sofort alte Auswahl, Badge und Aktion verwerfen. Nach Versand Doppelklick verhindern, bei Fehler Eingaben behalten und Wiederholung anbieten. Erfolg erst bei bestätigtem Stand.
- `src/lib/lobby/phases.ts` und `season-server.ts::advancePhase` beachten. In der Lobby Clubbereitschaft, danach `members.phase_done` verwenden. „2/2 bereit“ allein genügt beim Deadline Day, in der Saison und im Cup nicht. Offene Auktionen, Begegnungen oder Turnierspiele können den Übergang verhindern. Bei fehlender Information zum zuständigen Bereich führen, Serverablehnung konkret erklären. Bestehende Ausnahmen für Finale, Qualifikation und Legacy-Phasen bewahren.

### Zustandsmatrix für Anzeige und Tests

| Situation | Was der Manager liest | Primärziel bzw. Verhalten |
|---|---|---|
| Lobby | „1 von 2 bereit“ | Eigene Bereitschaft ändern, Start nur bei zulässigem Host-Start |
| Draft, eigener Zug | „Du wählst jetzt · Runde 2 · Pick 3 von 16“ | „Spieler auswählen“ → `draft`, gefilterter Pool |
| Draft, fremder Zug | „Pool United wählt gerade“ | Kader ansehen als Nebenaktion, bei Zugwechsel automatisch aktualisieren |
| Draft beendet | „16 von 16 Spielern im Kader“ | „Draft abschließen“ für eigenen Phasenstatus, Rücknahme gemäß bestehender Funktion |
| Saisonpause | „1 Auswahl offen · 2 Möglichkeiten“ | Offene Scoutingkarte direkt öffnen, Training und Ausbau korrekt einordnen |
| Auktion, eigener Zug | „Du bietest auf …“ | „Zur Auktion“ → `deadline`, auch wenn `phase_done` bereits gesetzt ist |
| Auktion, fremder Zug | „… ist am Zug“ | Höchstgebot und Status, kein aktiver Bieten-Button |
| Ereignis mit Auswahl | „Entscheide über …“ | Genau diese Auswahl öffnen, auch nach „Später“ |
| Aufstellung unvollständig oder verletzt | „Ein Platz im Angriff ist frei“ | „Aufstellung prüfen“ → `lineup`, konkreten Platz markieren. Bestehendes Spielen trotz Warnung erhalten |
| Aufstellung gültig, noch offen | „Dein Team ist spielbereit“ | „Aufstellung bestätigen“ am eigenen Spiel. Speichern und verbindliches Bestätigen getrennt lassen |
| Bestätigt gegen CPU | „Bereit gegen …“ | „Spiel simulieren“, ggf. verfügbare Geheimwaffe vorher anbieten |
| PvP | „2. Drittel · Du bist dran“ oder „Warte auf …“ | Bestehende Drittel- und Kartenfenster abbilden. Eigene Freigabe, Gegnerfreigabe und zulässige Host-Aktion unterscheiden |
| Eigenes Spiel beendet | „0:3 gegen …“ | Ergebnis zeigen, bei laufendem Spieltag offene Begegnung benennen. Nach automatischem Wechsel aktuellen Gegner priorisieren |
| Alle eigenen Pflichten erledigt | „Du bist fertig · 1 von 2“ | Fehlenden Club nennen. Host bekommt erst bei zulässigem Wechsel „[Zielphase] starten“ |
| Saisonende und Cup | „Saisonbilanz ansehen“ bzw. „Dein Pokalspiel“ | Bilanz oder `continental`, für Nichtqualifizierte Turnierstatus zeigen |
| Spiel beendet | „Endstand“ | `game_end`, keine weitere Phasenaktion |

Die Beispiele sind dynamisch zu befüllen. „Jetzt nötig“ richtet sich nach den tatsächlichen Regeln. Aus einer freien Kapazität allein folgt keine Pflicht. Im Zweifel die bestehende Aktion und ihre Serverprüfung verfolgen.

## B · Dashboard und Navigation neu ordnen

**Oberfläche** · `game-dashboard.tsx` mit `GameDashboardContent`, `DashboardView`, `MobileGameNav`, `renderView`, außerdem `lib/dashboard-helpers.ts`, `shared/view-guide-panel.tsx`, `shared/view-section-nav.tsx` und `lib/view-guides.ts`.

1. Kompakte Kopfzeile mit Club, Saison, Phase, gegebenenfalls Spieltag und „Aufgaben (n)“. Spielcode, Speicherzeitpunkt und Host-Werkzeuge ins Spielmenü. Die aktuelle Phase und aktive Ansicht auch auf dem Handy klar unterscheiden.
2. Dashboard zuerst mit eigener Aufgabe, Kontext und **einer** hervorgehobenen Aktion. Danach offene und optionale Schritte, Managerstatus, letztes Ergebnis, dann Vereinszahlen und Historie. Doppelte Angaben zu Budget, Phase und Verein entfernen. Bei Wartezustand keine scheinbar aktive Hauptaktion.
3. In Detailansichten die lokale Hauptaktion im passenden Abschnitt zeigen. Keine zweite gleichwertige Schaltfläche im Kopf. Von jeder Ansicht öffnet „Aufgaben“ eine Liste, von dort führt ein Klick zum konkreten Ziel. Bestehende URLs `/games/<room>?view=…` nutzen, fehlende Abschnittsanker ergänzen, eingeklappte Abschnitte öffnen, Fokus setzen. Zurück erhält Filter und Scrollposition soweit sinnvoll.
4. Desktop-Navigation in **Spiel**, **Mein Verein**, **Wettbewerb** gliedern. Aktuellen Sonderbereich oben anheften, inaktive Bereiche unter „Weitere Phasen“ mit Grund erreichbar halten. Admin/Entwicklung separat einklappen. Mobil vier Ziele „Start“, „Team“, „Spieltag“, „Mehr“ mit Text und Icon. „Team“ führt zum Kader mit direktem Weg zur Aufstellung. Alle bisherigen Ansichten erreichbar halten.
5. Statt mehrerer Absätze beim ersten Aufruf einen kontextbezogenen Satz und „Hilfe“ anbieten. Bestehende gespeicherte Präferenzen respektieren. Nur Hilfetexte einklappen, keine Kosten, Folgen oder Pflichtentscheidungen.

**Abnahme** · Aus einer fremden Ansicht in höchstens zwei Interaktionen zur Aufgabe, vom Dashboard in einer. Bei 375 × 812 und 1280 × 850 sind nächste Aktion oder Wartegrund ohne Scrollen zu sehen. Bei Test 1 und Test 2 stimmen Zähler und Detailansicht nach Wechsel überein.

## C · Aufstellung und Spieltag

**Oberfläche** · `views/lineup-view.tsx`, `game-lineup-board.tsx`, `captain-panel.tsx`, `views/matchday-view.tsx`, `shared/fixture-side-card.tsx`, `shared/match-result-detail.tsx`, `matchday-summary-panel.tsx`, `match-cards-panel.tsx`.

- Mobile Formation mit kompakten Trikots oder Spielerplätzen statt übergroßer Sammelkarten. Jede Reihe nach tatsächlicher Spielerzahl aufteilen. Fünferkette bei 375 px berücksichtigen. Nachname, Stärke und Positionsabweichung sichtbar, lange Namen sinnvoll kürzen, vollständige Daten per Tippen und Tastatur. Details und Aktionen unter dem Feld oder im unteren Dialog. Torwart und Bank mit eigenem Abstand.
- Tippen auf Bankspieler zeigt „Wähle einen Platz für …“, hebt mögliche Ziele hervor und bietet „Abbrechen“. Nach Tausch Rückmeldung und „Rückgängig“ für den lokalen Entwurf. Drag & Drop und bisherige Regeln für Positionsabzüge erhalten. „Beste Elf“ aktualisiert den Entwurf. „Entwurf 11/11 · Ungespeichert“ und nach Erfolg „Aufstellung gespeichert“ statt widersprüchlicher Zähler. Ersatzkeeper Given berücksichtigen.
- Nur aktuelle eigene Begegnung zunächst vollständig zeigen. Gegner, Spieltag, Status, aktuelle Drittel, verfügbare Karten und nächste erlaubte Aktion zusammenhalten. Rückblick, Fremdspiele, Statistik und Regeln darunter einklappen. Bei Host-Aufgaben in einer fremden Begegnung diese gezielt verlinken. Keine verdeckten PvP-Daten vorzeitig offenlegen.
- Überbreite zuerst im Rückblick und in den verschachtelten Spielkarten messen. Grid-Spalten mit schrumpfbaren Mindestbreiten, flexible Kinder mit `min-width: 0`, lange Namen umbrechen, bei Platzmangel stapeln. Kein globales Abschneiden der Seite. Aktionsleiste, Chat und feste Hinweise dürfen keine Ziele verdecken.

**Abnahme** · Alle vorhandenen Formationen einschließlich 5-3-2 bei 375 px ohne Kartenüberlappung. Banktausch per Touch und Maus, Speichern, Reload, Verletzungswarnung, CPU-Spiel und PvP mit zwei Browserkontexten testen. Bei 375 px bleibt die Dokumentbreite auch mit geöffnetem Popup bei 375 px.

## D · Entscheidungen und Meldungen

**Oberfläche** · `game-changer-choice-modal.tsx`, `game-changer-popup.tsx`, `game-events-dock.tsx`, `pending-effects-list.tsx`, `match-news-ticker.tsx`, `shared/bottom-stack.tsx`, `game-chat.tsx` und `../dev/dev-user-switcher.tsx`.

- Entscheidungen unter „Aufgaben“, reine Berichte in „Neuigkeiten“ bündeln. Zehn Meldungen ergeben eine Zusammenfassung mit „Alle anzeigen“ und „Alle gelesen“. Das Lesen einer Meldung erledigt keine Auswahl. Zeitkritische Kartenfenster weiter direkt anbieten.
- „Später“ über Ansichtswechsel und Reload innerhalb derselben Tabsitzung merken, je Spiel, Manager und Entscheidungs-ID. Heute ist `minimized` komponentenlokal. Alle offenen IDs listen, bei Auswahl genau den gewählten Dialog anzeigen. Erledigte IDs entfernen. Neue Entscheidungen eigenständig behandeln.
- Bei Entlassungen Mindestwert, ausgewählte Spieler und Folgen direkt am Button zeigen, z. B. „2 Spieler entlassen · 4 Sterne“. Vor dem endgültigen Absenden konkrete Folgen bestätigen lassen. Bei geänderten Kaderdaten neu prüfen. Kein unabsichtliches Auslösen durch Öffnen des Dialogs.
- Auf Mobilgeräten Inhaltsbereich scrollbar, sichtbarer Dialogtitel und erreichbare Aktionszeile inklusive sicherem Bildschirmrand. Fokus im Dialog halten und beim Schließen zurückgeben. Testleiste hinter Dialogen halten. Bei Meldungen „3 von 10“ oder „Noch 7“ eindeutig zählen.

**Abnahme** · „Später“ → Kader → Hall of Fame → Reload öffnet dieselbe Auswahl nicht ungefragt. Per Aufgabenliste wieder erreichbar. Zwei offene Entscheidungen unabhängig behandeln. „Alle gelesen“ mittig per Touch erreichbar. Kein Popup-Stapel.

## E · Draft, Saisonpause und Deadline Day

- `views/draft-view.tsx` · Zug, Runde, Pick der Runde und eigener Kaderstand auseinanderhalten. Positionsbedarf neben Filtern, Spielerpool vor Historie und Regelhilfe. Nach Pick im Pool bleiben und Zugwechsel anzeigen. Bei fremdem Zug keine Wand aus identischen deaktivierten Buttons.
- `views/training-scouting-views.tsx`, `views/club-views.tsx`, `sponsor-panel.tsx` · bestehende Checkliste erweitern. Versuche, offene Karten, verbleibende Investitionen, Personal, Sponsoring und Comeback-Bonus mit tatsächlicher Verfügbarkeit und Zielabschnitten. Die heutige Prüfung „irgendeine Investition vorhanden“ mit erlaubter Anzahl abgleichen. Bereits nach einer von zwei Aktionen darf „1 verfügbar“ nicht verschwinden. Kein Angebot oder erschöpfte Kapazität klar benennen.
- `views/deadline-view.tsx` · Spieler, Höchstgebot, führender Club, eigenes Budget und Mindestgebot zusammen. „Für … bieten“ und „Passen“ unterscheidbar. Vorhandene Gebotsschritte, Preisgrenzen, Kaderlimit und Turnus verwenden. Bei neuem Gebot veraltete Werte nicht automatisch absenden. Keine erfundene Countdown-Frist.
- `continental/`, `game-end-view.tsx` · Qualifikation, ausstehende Paarung, Finalstatus und nächste erlaubte Aktion nach gleichem Muster darstellen.

**Abnahme** · Mit Testdaten mindestens einen vollständigen Rollenwechsel je Phase, Restkapazität 1/2, ungelöste Scoutingkarte, keine verfügbaren Angebote, ungültiges Gebot, Host und Nicht-Host prüfen. Diese Sonderfälle sind geplante Regressionstests, keine Behauptung über bereits beobachtete Fehler.

## F · Visuelle Gestaltung und weitere Ansichten

[Vorlage mit umschaltbaren Zuständen](spieltag.html) als Richtung für Hierarchie und Abstände verwenden. Bestehende Wappen, Kartenfarben und Fußballcharakter erhalten. Gemeinsame Werte in `src/app/globals.css` und wiederverwendbaren Komponenten statt individueller Farbwerte pro Ansicht.

| Element | Gestaltung |
|---|---|
| Hintergrund und Fläche | Dunkles Grün #091310, Fläche #12211D, dezente Kante #30443D. Höchstens zwei sichtbare Ebenen je Bereich |
| Text | #F4F8F5, sekundär #B8C9C1. Clubfarbe für Wappen und Akzente. Kontrast von Text auf tatsächlichem Hintergrund prüfen |
| Aktion | Limette #C2F565 mit dunkler Schrift für die wichtigste Aktion. Sekundär umrissen. Rot nur für Gefahr, Amber für offene Auswahl, Haken + Text für erledigt |
| Typografie | Bestehende Schrift. Haupttitel 28–32 px, mobil 22–26 px, Fließtext 16 px, Zusatztext 14 px. Tabellarische Ziffern für Geld und Ergebnisse |
| Raster | Abstände 4/8/12/16/24/32 px. Mobil 16 px Seitenrand, Desktop 24–32 px. Bedienelemente mindestens 44 × 44 px. Flächenradius 12–16 px |
| Interaktion | Sichtbare Fokusmarkierung, verständliche Beschriftung, keine Information nur über Farbe oder Hover. Reduzierte Bewegung respektieren. Textkontrast mindestens 4,5 zu 1 für normalen Text |

- **Vereinsgelände** · `views/club-views.tsx::FacilityUpgradePanel` und `renderStadiumEffects`. Stufe und Preis als Zeilen oder 2×2-Raster mit ausreichender Breite. Aktuelle Stufe, nächste Kosten und Bedingung lesbar. Keine dunkelblaue Schrift auf schwarzem Grund.
- **Kader** · `SquadHubPanel`, `SquadPanel`. Spieler vor Statistik. Nach Position, Einsatzstatus und Stärke filtern. Namen, Rolle, Verletzung und Startelfstatus auch ohne Hover erkennbar. Kürzungen in Details vollständig auflösen.
- **Transfermarkt** · `views/transfer-market-view.tsx`. Markt, Angebote und Verkäufe getrennt anwählbar. Offene Angebote zählen. Pro Spieler eine Hauptdarstellung. Transferwert, Scoutingwert und Gewinn als beschriftete Zeilen statt kollidierender Minispalten. Kosten und Folgen direkt vor Kauf/Verkauf.
- **Tabelle** · `views/table-view.tsx`. Unterschied zwischen Managerwertung und Ligatabelle in je einem Satz erklären. Mobil Rang, Club und Punkte zuerst. Weitere Daten aufklappbar oder lokal scrollbar mit fixierter Clubspalte und sichtbarem Hinweis. Eigener Club mit „Du“ und ausreichendem Kontrast.
- **Prestige** · `prestige-view.tsx`, `prestige-earning-guide.tsx`. Eigener Stand, Ziel, letzte Änderung und Grund vor langem Regelwerk. Negative Werte korrekt anzeigen. Große Zahlen lokalisieren, Einstellungen des Spiels respektieren.
- **Hall of Fame** · `hall-of-fame-view.tsx`. Ein sinnvoller leerer Zustand pro Kategorie. „Top 0“ entfernen. Bedeutung von „Vollendete Karriere“ bei aktiven Spielern prüfen und den tatsächlichen Erfolg benennen.

## G · Abnahme und Übergabe

1. [Befundliste](befunde.md) Punkt für Punkt abhaken. Insbesondere deutsche Texte, technische Altmeldungen, Kontrast, Tastatur und Touch prüfen.
2. Für A tabellengetriebene Tests in `tests/manager-tasks.test.ts` nach bestehendem Muster. Zusätzlich drei und vier Manager, gleiche Snapshots, verspätete Updates, zwei gleichzeitige Aufgaben, Zuschauer, fehlende Daten, bereits fertiger Host mit offener Auktion, keine Pflicht mehr und Endspiel abdecken. Bestehende Tests für Aufstellung, Spieltagsbericht und Game Changer weiterführen.
3. `npm run typecheck`, `npm run lint`, `npm test` ausführen. Fehler mit Ausgangsstand vergleichen. Für Browserprüfungen lokale Next.js-Anleitung beachten. Playwright ist aktuell keine Projektabhängigkeit. Einen verfügbaren Testläufer nutzen oder den manuellen Ablauf mit Bildern dokumentieren.
4. Alle neun Hauptansichten und Draft auf 375 × 812 sowie 1280 × 850 prüfen. Zusätzlich 320, 390, 768 und 1440 px für kritische Layouts, 200 % Zoom und lange Clubnamen. Dokumentbreite gegen sichtbare Breite messen, Kollisionen zusätzlich visuell kontrollieren. Alle Dialogaktionen über ihre Mitte anklicken. Auch mit eingeblendeter Testleiste prüfen.
5. Lokaler Testmodus ohne Login. Nur dafür vorgesehene Teststände verwenden, für reproduzierbare Phasen isolierte Fixtures vorziehen. Kein Zurücksetzen bestehender Runden. Bei Login abbrechen. Keine Zugangsdaten, keine externen Einstellungen ändern. Realtime mit getrennten Browserkontexten prüfen. Keine echten Spieldaten in Test-Fixtures übernehmen.
6. Kurzer Nutzertest mit möglichst drei unvorbereiteten Personen. Jeweils ohne Hilfestellung fragen „Was musst du jetzt tun?“, „Was ist noch offen?“ und „Auf wen wartest du?“. Ziel bei mindestens vier von fünf Szenarien je Person innerhalb von fünf Sekunden die richtige nächste Aktion benennen. Messwerte und Fehlwege dokumentieren, fehlenden Nutzertest offen lassen.
7. Abschluss je Arbeitspaket mit Status **bestanden / offen / blockiert**, Testumgebung und Screenshots. Keine neuen Konsolenfehler. Ladezeiten bei vergleichbar warmem Dev-Server vor und nach dem Umbau über mehrere Aufrufe vergleichen. Keine zusätzliche Spielstandabfrage pro Navigationsbadge.

