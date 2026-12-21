# Superclub · UI, Grafik und Gameplay: Analyse und Vorschläge

Stand: 21.12.2026. Alles hier ist ein Vorschlag, nichts davon ist umgesetzt, außer dem Abschnitt „Schon erledigt“.

**Grundlage**
- Durchgang durch Start, Spieltag, Aufstellung, Kader, Vereinsgelände, Tabelle und Prestige auf dem Handy (375 px), Spieltag und Vereinsgelände auch auf dem Desktop, im Testspiel KSA-77.
- Regeln im Code.
- Balancing-Simulator: 2 Spiele mit je 6 Saisons und 4 Managern. Das ist eine kleine Stichprobe, die Zahlen zeigen nur die Richtung.
- Eigene Rechnung zu den Siegchancen: 20.000 simulierte Spiele je Stärkeunterschied, ohne Archetypen, Captain und Stürmer ab 4 Sternen.

## Schon erledigt

- Der Kontostand steht auf jeder Seite in der Kopfzeile. Ein Tipp darauf öffnet die Finanzen.
- Beträge ab 1 Mrd. werden nicht mehr gerundet: „1.015 Mio. €“ statt „1 Mrd. €“.
- Die Saisonprognose rechnete während der Saison mit dem Ligaplatz inklusive CPU-Teams statt mit dem Manager-Platz. In KSA-77 zeigte sie −6 Mio. €, richtig sind +84 Mio. €. Falsch war nur die Anzeige, gebucht wurde immer richtig.

## Umgesetzt: Spielbogen (Dezember 2026)

Gilt nur für neue Spiele. Laufende Spielstände behalten 32er-Cup, alte Punkte und ihr Prestigeziel.

- **Spiellänge** wird beim Erstellen gewählt und ist bis zum Draft vom Host änderbar: Prestigeziel und Saisonlimit (oder keins). Voreinstellungen: Kurz 25 / 6 Saisons, Normal 50 / 10, Lang 80 / 15.
- **Letzte Saison einleiten** (Host, Einstellungen): Die nächste noch nicht angepfiffene Saison wird die letzte.
- **Continental Cup** mit 16 Teams: alle Manager dabei, Setzliste nach Ligaplatz, CPU-Stärke nach Kadern und Saison, Prestige 2 / 4 / 7 / 12 für die höchste Runde.
- **Transfermarkt:** Kader sortierbar nach Position, Marktwert, Verkaufserlös, Gewinn und Stärke.

## 1. UI und UX

| # | Beobachtung | Vorschlag | Aufwand |
|---|---|---|---|
| U1 | Die sechs Vereinswappen haben einen weißen Hintergrund und wirken im dunklen Design wie eingeklebt. | Freistellen und verkleinern (jetzt rund 1 MB je Datei). | klein |
| U2 | Der Spieltag sieht aus wie ein Formular: „offen“, „Drittel –“, „Punkte –“. Dabei ist er der Höhepunkt des Spiels. | Spielszene mit großen Wappen, Anzeigetafel, Vergleich Abwehr/Mittelfeld/Angriff und Drittel für Drittel aufgedeckten Würfeln. | mittel |
| U3 | Auf Tabelle, Kader und Vereinsgelände steht zuerst ein Hilfekasten, auf dem Handy bis zu sechs Zeilen hoch. | Hilfe ans Seitenende wie bei Prestige und Transfermarkt. | klein |
| U4 | In der Tabelle kommt zuerst das Positionsboard, auf dem Handy erst danach die Tabelle. | Tabelle zuerst, Positionsboard darunter. | klein |
| U5 | Der Hinweis „Aufstellung prüfen“ verdeckt auf dem Handy Inhalte. Kopfzeile und Navigation zeigen dieselbe Aufgabe schon. | Hinweis nur zeigen, wenn sich etwas ändert, und nach einigen Sekunden einklappen. | klein |
| U6 | Nach längerer Pause kommen 30 Meldungen auf einmal. Die Etiketten sind englisch („Bad News“). | „Was seit deinem letzten Besuch passiert ist“: die drei wichtigsten Meldungen, Rest eingeklappt, deutsche Etiketten. | mittel |
| U7 | Nach einer Zahlung sieht man nicht, was sich am Kontostand geändert hat. | Kurz „−15 Mio. €“ am Kontostand einblenden, dazu ein Kontoauszug. | klein bis mittel |
| U8 | Die linke Leiste zeigt auf dem Desktop einen weißen Scrollbalken. | Dunkler, schmaler Balken. | klein |

## 2. Grafiken

| # | Grafik | Wo | Wirkung |
|---|---|---|---|
| G1 | Freigestellte Wappen, dazu ein Wappen-Baukasten für eigene Vereine | überall | hoch |
| G2 | Stadion in vier Ausbaustufen | Vereinsgelände, Hintergrund am Spieltag | hoch: Investitionen werden sichtbar |
| G3 | Pokale für Liga, Continental Cup und bester Manager | Saisonende, Hall of Fame, Trophäenschrank | hoch |
| G4 | Titelseite der „Superclub Zeitung“ | Saisonrückblick, große Transfers, Game Changer | hoch |
| G5 | Spielerporträts oder Silhouetten je Position | Spielerkarten | mittel, braucht viele Bilder in einem Stil |
| G6 | Erfundene Sponsorenlogos, Trikots mit Sponsor | Sponsoring, Aufstellung | mittel |
| G7 | Stimmungsbilder für Draft, Deadline Day und Saisonende | Kopf der jeweiligen Seite | mittel |

G1, G3, G4, G6 und die Trikots gehen als Vektorgrafik: scharf, klein und in Vereinsfarben einfärbbar. G2, G5 und G7 wirken als gemalte oder generierte Bilder besser.

## 3. Was am Gameplay klemmt

### 3.1 Prestige: Das Ziel ist kaum erreichbar

- Das Standardziel ist 100. Nach 6 Saisons lagen die Strategien im Schnitt bei −7 bis 17 Punkten, der beste Einzelwert war 25.
- In diesem Tempo dauert ein Spiel über 20 Saisons. Eure Spiele endeten meist nach 6 bis 8.
- Punkte gibt es fast nur für Platz 1, Platz 2 und einmalige Ziele. Wer hinten liegt, sieht lange keinen Fortschritt.

**Vorschlag:**
1. Beim Start die Spiellänge wählen: **Kurz** (rund 6 Saisons, Ziel 25), **Mittel** (rund 10, Ziel 45), **Lang** (Ziel 100). Die Werte vor dem Einbau mit dem Simulator prüfen.
2. Alternativ ein festes Ende nach Saison N, dann gewinnt das meiste Prestige. Eine „finale Saison“ kennt das Spiel schon.
3. Mehr kleine Punktequellen: +1 je Sieg gegen einen Manager, +2 bis +4 für ein erfülltes Saisonziel, Punkte für jede Pokalrunde ab dem Viertelfinale.

Prestige bleibt damit die Siegbedingung, aber das Rennen ist in jeder Saison spürbar.

### 3.2 Continental Cup: Er findet oft gar nicht statt

- Teilnehmen darf nur, wer den Status „Mittlerer Tabellenplatz“ hat, also mindestens 60 Punkte aus Kadersternen und Siegpunkten.
- Im Simulator hatten die besten Strategien nach 6 Saisons im Schnitt 45 bis 48 Kadersterne. Qualifiziert sich niemand, entfällt das Turnier ohne Ersatz.
- Wer teilnimmt, trifft auf sehr starke CPU-Teams (bis 27 Sterne je Zone). Geschätzte Chance auf den Turniersieg:

| Eigene Stärke je Zone | Chance auf den Titel |
|---|---|
| 18 | höchstens 0,1 % |
| 21 | höchstens rund 1 % |
| 24 | höchstens rund 8 % |
| 27 | rund 20 bis 40 % |
| 30 | über 80 % |

**Vorschlag:**
1. Qualifikation über die Liga: Die zwei besten Manager sind immer dabei, weitere über den Tabellenplatz.
2. CPU-Stärke an die Saison koppeln, statt sie fest vorzugeben.
3. Prestige ab dem Viertelfinale: 3 / 6 / 10 / 20.
4. Manager in getrennte Hälften losen, damit ein Finale unter Freunden möglich ist.
5. Später ein kleiner zweiter Pokal für alle, die sich nicht qualifizieren, damit niemand zuschaut.

### 3.3 Geld verliert seinen Wert

- Die Strategie „macht nichts“ hatte nach 6 Saisons 481 Mio. €. Selbst der Letzte von vier Managern bekommt 70 Mio. € Prämie, bei rund 30 Mio. € Gehältern.
- Nach dem Ausbau fehlt ein Grund, Geld auszugeben. In KSA-77 liegt über 1 Mrd. € herum.

**Vorschlag:** Stars kosten überproportional viel Gehalt (z. B. 1 / 2 / 3 / 5 / 8 / 12 Mio. € für 1 bis 6 Sterne), Gebäude kosten Unterhalt, und die Prämien für hintere Plätze sinken etwas. Spieler verdienen dann spürbar unterschiedlich, und Verkäufe werden zur echten Entscheidung.

### 3.4 Spiele sind früh entschieden

| Vorsprung je Zone | Sieg | Remis |
|---|---|---|
| 0 | 43 % | 14 % |
| 1 | 61 % | 12 % |
| 2 | 76 % | 9 % |
| 3 | 87 % | 6 % |
| 5 | 98 % | 1 % |

Bei zwei Managern hängt die Managerwertung außerdem an einem einzigen direkten Duell pro Saison.

**Vorschlag:**
- **Ansprache vor dem letzten Drittel:** „Offensiv“, „Kompakt“ oder „Alles nach vorn“. Verschiebt Stärke zwischen den Zonen, verdeckt gewählt. Das gibt Einfluss, ohne die Würfel zu ersetzen.
- **Hin- und Rückspiel** als Standard bei zwei oder drei Managern. Den Modus gibt es schon.

### 3.5 Aufholen gelingt selten

Nur 2 von 12 Letztplatzierten kamen in der Folgesaison in die obere Hälfte. Der Comeback-Bonus reicht nicht. Saisonziele (4.1) helfen hier am meisten, weil sie sich am eigenen Verein messen.

## 4. Neue Inhalte

| # | Idee | Warum sie passt | Aufwand |
|---|---|---|---|
| 4.1 | **Saisonziele des Vorstands:** Vor der Saison eines von drei Zielen wählen (sicher, ehrgeizig, riskant). | Jeder hat jede Saison etwas zu gewinnen, füttert das Prestige-Rennen. | mittel |
| 4.2 | **Derbys und Rivalitäten:** Aus der Bilanz zweier Manager entsteht ein Derby mit Extra-Prestige. | Nutzt genau das, was unter Freunden Spaß macht. | klein bis mittel |
| 4.3 | **Saisonrückblick als Zeitung** mit Spieler der Saison, Transfer der Saison und größter Blamage. | Viel Atmosphäre, keine Regeländerung. | mittel |
| 4.4 | **Trophäenschrank und Vereinschronik** | Lange Spiele bekommen eine Geschichte. | mittel |
| 4.5 | **Form der Spieler:** heiß, normal oder kalt mit ±1 Stern nach den letzten Spielen. | Die Aufstellung ist nicht jede Woche dieselbe. | mittel |
| 4.6 | **Karriereende** mit Abschiedsspiel; Legenden kommen als Trainer zurück. | Kader bleiben in Bewegung, Jugend wird wichtiger. | groß |
| 4.7 | **Interviews** nach dem Spiel mit zwei Antworten und kleiner Wirkung. | Typisches Manager-Gefühl, ein Tipp Aufwand. | mittel |

Form und Karriereende sollten erst nach der Balance kommen, weil sie sonst schwer einzuschätzen sind.

## 5. Empfohlene Reihenfolge

1. **Atmosphäre ohne Regeländerung:** U1 bis U5, U8, dazu G1, G2 und G3. Der Spieltag (U2) bringt am meisten.
2. **Spielbogen reparieren:** Spiellänge mit Prestigeziel, Continental Cup und Saisonziele (3.1, 3.2, 4.1). Diese drei hängen zusammen.
3. **Wirtschaft:** Gehälter und Unterhalt (3.3), mit dem Simulator vorher und nachher.
4. **Geschichten:** Zeitung, Derbys, Trophäenschrank (4.2 bis 4.4), danach Ansprache und Form.

Regeländerungen sollten nur für neue Spiele gelten. Laufende Spielstände behalten ihre Regeln.

## 6. Was ihr entscheiden müsst

- Wie lange soll ein normales Spiel dauern: rund 6, rund 10 oder mehr Saisons?
- Soll der Continental Cup jedes Mal stattfinden oder etwas Besonderes für starke Vereine bleiben?
- Dürfen Bilder für Stadion und Spieler generiert werden (kostet Credits), oder alles als Vektorgrafik?
