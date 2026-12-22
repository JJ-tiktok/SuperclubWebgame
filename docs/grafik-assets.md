# Grafik-Assets

Diese Liste nennt alle 86 Grafiken, für die das Spiel einen Platz hat. Sie entsteht aus `src/lib/assets/art-slots.ts` (`npm run assets:doc`).

## So kommt eine Grafik ins Spiel

1. Datei unter `public/assets/` mit genau diesem Namen ablegen, zum Beispiel `public/assets/crests/vanguard-fc.webp`.
2. Erlaubt sind `.webp`, `.png`, `.svg` und `.jpg`. Am besten WebP: Wappen und Pokale unter 60 KB, breite Bilder unter 250 KB.
3. `npm run dev` oder `npm run build` erkennt die Datei von selbst. Bei laufendem Server einmal `npm run assets:manifest` ausführen.

Solange eine Datei fehlt, zeichnet das Spiel eine eigene einfache Fassung. Die Grafiken können also einzeln dazukommen.

Empfohlene Reihenfolge: Wappen, Pokale, Stadion, Zeitung, Stimmungsbilder, Spielerporträts, Sponsorenlogos.

## G1 Wappen

Zu sehen in: Kopfzeile, Tabelle, Spieltag, Zeitung.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `crests/apex-river-united` | Wappen Apex River United | 512 × 512 | transparent | ja |
| `crests/blackwood-athletic` | Wappen Blackwood Athletic | 512 × 512 | transparent | ja |
| `crests/crimson-cape-fc` | Wappen Crimson Cape FC | 512 × 512 | transparent | ja |
| `crests/fc-dynamo-draft` | Wappen FC Dynamo Draft | 512 × 512 | transparent | ja |
| `crests/golden-meadow-united` | Wappen Golden Meadow United | 512 × 512 | transparent | ja |
| `crests/vanguard-fc` | Wappen Vanguard FC | 512 × 512 | transparent | ja |
| `crests/desert-falcons` | Wappen Desert Falcons | 512 × 512 | transparent | ja |
| `crests/harbor-town` | Wappen Harbor Town | 512 × 512 | transparent | ja |
| `crests/ironvale-athletic` | Wappen Ironvale Athletic | 512 × 512 | transparent | ja |
| `crests/lakeside-rovers` | Wappen Lakeside Rovers | 512 × 512 | transparent | ja |
| `crests/mountain-united` | Wappen Mountain United | 512 × 512 | transparent | ja |
| `crests/northbridge-city` | Wappen Northbridge City | 512 × 512 | transparent | ja |
| `crest-kit/symbol-1` | Wappenbaukasten: Löwe | 256 × 256 | transparent | nein |
| `crest-kit/symbol-2` | Wappenbaukasten: Adler | 256 × 256 | transparent | nein |
| `crest-kit/symbol-3` | Wappenbaukasten: Stern | 256 × 256 | transparent | nein |
| `crest-kit/symbol-4` | Wappenbaukasten: Krone | 256 × 256 | transparent | nein |
| `crest-kit/symbol-5` | Wappenbaukasten: Wolf | 256 × 256 | transparent | nein |
| `crest-kit/symbol-6` | Wappenbaukasten: Flamme | 256 × 256 | transparent | nein |
| `crest-kit/symbol-7` | Wappenbaukasten: Blitz | 256 × 256 | transparent | nein |
| `crest-kit/symbol-8` | Wappenbaukasten: Eiche | 256 × 256 | transparent | nein |

Prompts:

- `crests/apex-river-united`: Fußballwappen als Schild, Motiv: Berggipfel über einem geschwungenen Fluss. Farben: Vereinsfarbe des bisherigen Wappens. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/blackwood-athletic`: Fußballwappen als Schild, Motiv: dunkle Tanne und gekreuzte Äste. Farben: Vereinsfarbe des bisherigen Wappens. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/crimson-cape-fc`: Fußballwappen als Schild, Motiv: Klippe mit Leuchtturm und wehendem Umhang. Farben: Karmesinrot und Weiß. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/fc-dynamo-draft`: Fußballwappen als Schild, Motiv: Blitz in einem Zahnrad. Farben: Vereinsfarbe des bisherigen Wappens. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/golden-meadow-united`: Fußballwappen als Schild, Motiv: Ähre vor aufgehender Sonne. Farben: Gold und Dunkelgrün. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/vanguard-fc`: Fußballwappen als Schild, Motiv: Helm mit Speerspitze. Farben: Vereinsfarbe des bisherigen Wappens. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/desert-falcons`: Fußballwappen als Schild, Motiv: Falke im Sturzflug vor einer Düne. Farben: #d97706 und Sand. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/harbor-town`: Fußballwappen als Schild, Motiv: Anker und Hafenkran. Farben: #9333ea und Weiß. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/ironvale-athletic`: Fußballwappen als Schild, Motiv: Amboss und Hammer. Farben: #dc2626 und Stahlgrau. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/lakeside-rovers`: Fußballwappen als Schild, Motiv: Segelboot auf Wellen. Farben: #0891b2 und Weiß. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/mountain-united`: Fußballwappen als Schild, Motiv: drei schneebedeckte Gipfel. Farben: #16a34a und Weiß. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/northbridge-city`: Fußballwappen als Schild, Motiv: Hängebrücke unter einem Stern. Farben: #2563eb und Weiß. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crest-kit/symbol-1`: Einfarbig weißes Wappensymbol: Löwe. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-2`: Einfarbig weißes Wappensymbol: Adler. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-3`: Einfarbig weißes Wappensymbol: Stern. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-4`: Einfarbig weißes Wappensymbol: Krone. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-5`: Einfarbig weißes Wappensymbol: Wolf. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-6`: Einfarbig weißes Wappensymbol: Flamme. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-7`: Einfarbig weißes Wappensymbol: Blitz. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.
- `crest-kit/symbol-8`: Einfarbig weißes Wappensymbol: Eiche. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.

## G2 Stadion in vier Ausbaustufen

Zu sehen in: Vereinsgelände.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `stadium/level-1` | Stadion Stufe 1 | 1600 × 600 | deckend | ja |
| `stadium/level-2` | Stadion Stufe 2 | 1600 × 600 | deckend | ja |
| `stadium/level-3` | Stadion Stufe 3 | 1600 × 600 | deckend | ja |
| `stadium/level-4` | Stadion Stufe 4 | 1600 × 600 | deckend | ja |

Prompts:

- `stadium/level-1`: kleiner Sportplatz mit Holztribüne, Abendstimmung mit Flutlicht, leicht erhöhte Ansicht von schräg vorn, gleicher Standort und gleiche Kamera in allen vier Bildern, unten ruhige dunkle Fläche für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `stadium/level-2`: Stadion mit zwei überdachten Tribünen, Abendstimmung mit Flutlicht, leicht erhöhte Ansicht von schräg vorn, gleicher Standort und gleiche Kamera in allen vier Bildern, unten ruhige dunkle Fläche für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `stadium/level-3`: geschlossenes Stadion mit vier Tribünen, Abendstimmung mit Flutlicht, leicht erhöhte Ansicht von schräg vorn, gleicher Standort und gleiche Kamera in allen vier Bildern, unten ruhige dunkle Fläche für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `stadium/level-4`: riesige Arena mit leuchtendem Dach, Abendstimmung mit Flutlicht, leicht erhöhte Ansicht von schräg vorn, gleicher Standort und gleiche Kamera in allen vier Bildern, unten ruhige dunkle Fläche für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

## G3 Pokale

Zu sehen in: Trophäenschrank, Zeitung.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `trophies/league` | Meisterschale | 512 × 512 | transparent | ja |
| `trophies/cup` | Continental Cup | 512 × 512 | transparent | ja |
| `trophies/best-manager` | Bester Manager | 512 × 512 | transparent | ja |

Prompts:

- `trophies/league`: Silberne Meisterschale mit Limettenakzent, frontal, mittig, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `trophies/cup`: Hoher goldener Henkelpokal mit Weltkugel, frontal, mittig, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `trophies/best-manager`: Bronzene Statuette: Taktiktafel mit Trillerpfeife auf Sockel, frontal, mittig, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

## G4 Superclub Zeitung

Zu sehen in: Chronik und Saisonende.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `newspaper/paper` | Zeitungspapier | 1200 × 1600 | deckend | nein |
| `newspaper/title-photo` | Titelbild | 1200 × 675 | deckend | ja |

Prompts:

- `newspaper/paper`: Leeres, leicht vergilbtes Zeitungspapier mit feiner Faserstruktur, gleichmäßig hell, ohne Schrift und ohne Linien. Darauf muss dunkle Schrift gut lesbar sein.
- `newspaper/title-photo`: Jubelnde Mannschaft von hinten unter Konfetti im Stadion, grobkörniges Schwarz-Weiß wie ein Zeitungsfoto, keine erkennbaren Gesichter, keine Schrift.

## G5 Spielerporträts

Zu sehen in: Kader, Vertragspoker und Auswahl von Talenten.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `players/gk-1` | Torwart, Variante 1 | 512 × 640 | transparent | nein |
| `players/gk-2` | Torwart, Variante 2 | 512 × 640 | transparent | nein |
| `players/gk-3` | Torwart, Variante 3 | 512 × 640 | transparent | nein |
| `players/def-1` | Abwehr, Variante 1 | 512 × 640 | transparent | nein |
| `players/def-2` | Abwehr, Variante 2 | 512 × 640 | transparent | nein |
| `players/def-3` | Abwehr, Variante 3 | 512 × 640 | transparent | nein |
| `players/mid-1` | Mittelfeld, Variante 1 | 512 × 640 | transparent | nein |
| `players/mid-2` | Mittelfeld, Variante 2 | 512 × 640 | transparent | nein |
| `players/mid-3` | Mittelfeld, Variante 3 | 512 × 640 | transparent | nein |
| `players/att-1` | Angriff, Variante 1 | 512 × 640 | transparent | nein |
| `players/att-2` | Angriff, Variante 2 | 512 × 640 | transparent | nein |
| `players/att-3` | Angriff, Variante 3 | 512 × 640 | transparent | nein |

Prompts:

- `players/gk-1`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-2`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-3`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-1`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-2`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-3`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-1`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-2`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-3`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-1`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-2`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-3`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

## G6 Sponsorenlogos

Zu sehen in: Sponsoring im Vereinsgelände und im Büro.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `sponsors/bockwurt-behrens` | Logo Bockwurt Behrens | 512 × 256 | transparent | nein |
| `sponsors/autohaus-rumpel` | Logo Autohaus Rumpel | 512 × 256 | transparent | nein |
| `sponsors/nadidos-basic-deal` | Logo Nadidos Basic Deal | 512 × 256 | transparent | nein |
| `sponsors/dorfsparkasse-kreditprogramm` | Logo Dorfsparkasse Kreditprogramm | 512 × 256 | transparent | nein |
| `sponsors/fupa-tv` | Logo FuPa TV | 512 × 256 | transparent | nein |
| `sponsors/amt-fuer-denkmalschutz` | Logo Amt für Denkmalschutz | 512 × 256 | transparent | nein |
| `sponsors/nadidos-performance-programm` | Logo Nadidos Performance Programm | 512 × 256 | transparent | nein |
| `sponsors/global-energy-drink` | Logo Global Energy Drink | 512 × 256 | transparent | nein |
| `sponsors/transfermarkt-de` | Logo Transfermarkt.de | 512 × 256 | transparent | nein |
| `sponsors/kinoy-to` | Logo Kinoy.To | 512 × 256 | transparent | nein |
| `sponsors/tipicolo` | Logo Tipicolo | 512 × 256 | transparent | nein |
| `sponsors/nadidos-elite` | Logo Nadidos Elite | 512 × 256 | transparent | nein |
| `sponsors/academy-first` | Logo Academy First | 512 × 256 | transparent | nein |
| `sponsors/ironwall-insurance` | Logo IronWall Insurance | 512 × 256 | transparent | nein |
| `sponsors/vereinsheim24` | Logo Vereinsheim24 | 512 × 256 | transparent | nein |
| `sponsors/nadidos-world-class` | Logo Nadidos World Class | 512 × 256 | transparent | nein |
| `sponsors/megastream-global` | Logo MegaStream Global | 512 × 256 | transparent | nein |
| `sponsors/future-stars-foundation` | Logo Future Stars Foundation | 512 × 256 | transparent | nein |
| `sponsors/royal-arena-group` | Logo Royal Arena Group | 512 × 256 | transparent | nein |
| `sponsors/nordlicht-energie` | Logo Nordlicht Energie | 512 × 256 | transparent | nein |
| `sponsors/velora-mobil` | Logo Velora Mobil | 512 × 256 | transparent | nein |
| `sponsors/kronberg-uhren` | Logo Kronberg Uhren | 512 × 256 | transparent | nein |

Prompts:

- `sponsors/bockwurt-behrens`: Erfundenes Firmenlogo „Bockwurt Behrens“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/autohaus-rumpel`: Erfundenes Firmenlogo „Autohaus Rumpel“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/nadidos-basic-deal`: Erfundenes Firmenlogo „Nadidos Basic Deal“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/dorfsparkasse-kreditprogramm`: Erfundenes Firmenlogo „Dorfsparkasse Kreditprogramm“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/fupa-tv`: Erfundenes Firmenlogo „FuPa TV“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/amt-fuer-denkmalschutz`: Erfundenes Firmenlogo „Amt für Denkmalschutz“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/nadidos-performance-programm`: Erfundenes Firmenlogo „Nadidos Performance Programm“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/global-energy-drink`: Erfundenes Firmenlogo „Global Energy Drink“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/transfermarkt-de`: Erfundenes Firmenlogo „Transfermarkt.de“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/kinoy-to`: Erfundenes Firmenlogo „Kinoy.To“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/tipicolo`: Erfundenes Firmenlogo „Tipicolo“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/nadidos-elite`: Erfundenes Firmenlogo „Nadidos Elite“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/academy-first`: Erfundenes Firmenlogo „Academy First“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/ironwall-insurance`: Erfundenes Firmenlogo „IronWall Insurance“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/vereinsheim24`: Erfundenes Firmenlogo „Vereinsheim24“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/nadidos-world-class`: Erfundenes Firmenlogo „Nadidos World Class“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/megastream-global`: Erfundenes Firmenlogo „MegaStream Global“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/future-stars-foundation`: Erfundenes Firmenlogo „Future Stars Foundation“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/royal-arena-group`: Erfundenes Firmenlogo „Royal Arena Group“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/nordlicht-energie`: Erfundenes Firmenlogo „Nordlicht Energie“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/velora-mobil`: Erfundenes Firmenlogo „Velora Mobil“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.
- `sponsors/kronberg-uhren`: Erfundenes Firmenlogo „Kronberg Uhren“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.

## G7 Stimmungsbilder

Zu sehen in: Lobby und Kopf der Ansichten Draft, Deadline Day und Saisonende.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `moods/lobby` | Lobby | 1600 × 500 | deckend | ja |
| `moods/draft` | Draft | 1600 × 500 | deckend | ja |
| `moods/deadline-day` | Deadline Day | 1600 × 500 | deckend | ja |
| `moods/season-end` | Saisonende | 1600 × 500 | deckend | ja |

Prompts:

- `moods/lobby`: Hell erleuchtetes Stadion bei Nacht, Blick vom Spielertunnel auf den Rasen, Flutlicht und leichter Nebel. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/draft`: Dunkler Konferenzraum mit großer Taktikwand und Spielerkarten im Lichtkegel. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/deadline-day`: Nächtliches Vereinsbüro, Uhr kurz vor Mitternacht, klingelnde Telefone, Regen am Fenster. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/season-end`: Leeres Stadion nach dem Abpfiff, Konfetti auf dem Rasen, Abendsonne. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

## G8 Gebäude in Ausbaustufen

Zu sehen in: Ausbaukarten im Vereinsgelände.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `buildings/training-1` | Training Stufe 1 | 960 × 540 | deckend | ja |
| `buildings/training-2` | Training Stufe 2 | 960 × 540 | deckend | ja |
| `buildings/training-3` | Training Stufe 3 | 960 × 540 | deckend | ja |
| `buildings/training-4` | Training Stufe 4 | 960 × 540 | deckend | ja |
| `buildings/scouting-1` | Scouting Stufe 1 | 960 × 540 | deckend | ja |
| `buildings/scouting-2` | Scouting Stufe 2 | 960 × 540 | deckend | ja |
| `buildings/scouting-3` | Scouting Stufe 3 | 960 × 540 | deckend | ja |
| `buildings/scouting-4` | Scouting Stufe 4 | 960 × 540 | deckend | ja |
| `buildings/medical-1` | Medizin-Zentrum Stufe 1 | 960 × 540 | deckend | ja |
| `buildings/medical-2` | Medizin-Zentrum Stufe 2 | 960 × 540 | deckend | ja |
| `buildings/medical-3` | Medizin-Zentrum Stufe 3 | 960 × 540 | deckend | ja |
| `buildings/analytics-1` | Analyse-Zentrum Stufe 1 | 960 × 540 | deckend | ja |
| `buildings/analytics-2` | Analyse-Zentrum Stufe 2 | 960 × 540 | deckend | ja |
| `buildings/analytics-3` | Analyse-Zentrum Stufe 3 | 960 × 540 | deckend | ja |
| `buildings/youth-academy-1` | Nachwuchsleistungszentrum Stufe 1 | 960 × 540 | deckend | ja |
| `buildings/youth-academy-2` | Nachwuchsleistungszentrum Stufe 2 | 960 × 540 | deckend | ja |
| `buildings/youth-academy-3` | Nachwuchsleistungszentrum Stufe 3 | 960 × 540 | deckend | ja |
| `buildings/construction-yard-1` | Bauhof Stufe 1 | 960 × 540 | deckend | ja |
| `buildings/plot` | Leerer Bauplatz | 960 × 540 | deckend | ja |

Prompts:

- `buildings/training-1`: abgenutzter Rasenplatz mit Holzhütte, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/training-2`: gepflegter Platz mit flachem Kabinengebäude, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/training-3`: Trainingszentrum mit verglastem Kraftraum, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/training-4`: Leistungscampus mit geschwungener Trainingshalle, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/scouting-1`: Holzhütte mit altem Kombi und Fernglas, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/scouting-2`: Backsteinhaus mit Satellitenschüssel, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/scouting-3`: verglastes Büro mit Beobachtungsturm, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/scouting-4`: Glasturm mit leuchtender Weltkugel, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/medical-1`: kleine Praxis mit weißem Transporter, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/medical-2`: Sportklinik mit zwei Etagen, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/medical-3`: Sportkrankenhaus mit Therapiebecken und Dachgarten, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/analytics-1`: Containerbüro mit Bildschirmen, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/analytics-2`: dunkler Kubus mit Bildschirmwand hinter Glas, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/analytics-3`: facettierter Glasbau mit leuchtendem Spielfeld-Hologramm, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/youth-academy-1`: kleines Backsteinhaus mit Jugendplatz, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/youth-academy-2`: Internat mit zwei Jugendplätzen, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/youth-academy-3`: Campus aus Holz und Glas mit Halle und drei Plätzen, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/construction-yard-1`: offene Werkhalle mit Bagger, Kran und Baumaterial, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `buildings/plot`: abgesteckter, leerer Bauplatz mit Schubkarre, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
