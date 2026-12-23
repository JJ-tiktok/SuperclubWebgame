# Grafik-Assets

Diese Liste nennt alle 239 Grafiken, für die das Spiel einen Platz hat. Sie entsteht aus `src/lib/assets/art-slots.ts` (`npm run assets:doc`).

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
| `crests/metro-lisbon` | Wappen Metro Lisbon | 512 × 512 | transparent | ja |
| `crests/warsaw-union` | Wappen Warsaw Union | 512 × 512 | transparent | ja |
| `crests/danube-fc` | Wappen Danube FC | 512 × 512 | transparent | ja |
| `crests/rhine-royals` | Wappen Rhine Royals | 512 × 512 | transparent | ja |
| `crests/iberia-elite` | Wappen Iberia Elite | 512 × 512 | transparent | ja |
| `crests/prague-united` | Wappen Prague United | 512 × 512 | transparent | ja |
| `crests/mediterraneo-sc` | Wappen Mediterraneo SC | 512 × 512 | transparent | ja |
| `crests/channel-fc` | Wappen Channel FC | 512 × 512 | transparent | ja |
| `crests/sevilla-sun` | Wappen Sevilla Sun | 512 × 512 | transparent | ja |
| `crests/alpine-vienna` | Wappen Alpine Vienna | 512 × 512 | transparent | ja |
| `crests/roman-legion` | Wappen Roman Legion | 512 × 512 | transparent | ja |
| `crests/london-elite` | Wappen London Elite | 512 × 512 | transparent | ja |
| `crests/germania-berlin` | Wappen Germania Berlin | 512 × 512 | transparent | ja |
| `crests/atlas-casablanca` | Wappen Atlas Casablanca | 512 × 512 | transparent | ja |
| `crests/central-belgrade` | Wappen Central Belgrade | 512 × 512 | transparent | ja |
| `crests/nordic-star-oslo` | Wappen Nordic Star Oslo | 512 × 512 | transparent | ja |
| `crests/french-capital` | Wappen French Capital | 512 × 512 | transparent | ja |
| `crests/copenhagen-north` | Wappen Copenhagen North | 512 × 512 | transparent | ja |
| `crests/helsinki-ice` | Wappen Helsinki Ice | 512 × 512 | transparent | ja |
| `crests/benelux-city` | Wappen Benelux City | 512 × 512 | transparent | ja |
| `crests/balkan-lions` | Wappen Balkan Lions | 512 × 512 | transparent | ja |
| `crests/scandinavia-red` | Wappen Scandinavia Red | 512 × 512 | transparent | ja |
| `crests/atlantic-porto` | Wappen Atlantic Porto | 512 × 512 | transparent | ja |
| `crests/alpine-zurich` | Wappen Alpine Zurich | 512 × 512 | transparent | ja |
| `crests/munich-titans` | Wappen Munich Titans | 512 × 512 | transparent | ja |
| `crests/black-sea-athletic` | Wappen Black Sea Athletic | 512 × 512 | transparent | ja |
| `crests/celtic-crown` | Wappen Celtic Crown | 512 × 512 | transparent | ja |
| `crests/glasgow-hoops` | Wappen Glasgow Hoops | 512 × 512 | transparent | ja |
| `crests/budapest-heroes` | Wappen Budapest Heroes | 512 × 512 | transparent | ja |
| `crests/milan-royal` | Wappen Milan Royal | 512 × 512 | transparent | ja |
| `crests/lowlands-ajax` | Wappen Lowlands Ajax | 512 × 512 | transparent | ja |
| `crests/eastern-gate` | Wappen Eastern Gate | 512 × 512 | transparent | ja |
| `crest-kit/symbol-1` | Wappenbaukasten: Löwe | 256 × 256 | transparent | ja |
| `crest-kit/symbol-2` | Wappenbaukasten: Adler | 256 × 256 | transparent | ja |
| `crest-kit/symbol-3` | Wappenbaukasten: Stern | 256 × 256 | transparent | ja |
| `crest-kit/symbol-4` | Wappenbaukasten: Krone | 256 × 256 | transparent | ja |
| `crest-kit/symbol-5` | Wappenbaukasten: Wolf | 256 × 256 | transparent | ja |
| `crest-kit/symbol-6` | Wappenbaukasten: Flamme | 256 × 256 | transparent | ja |
| `crest-kit/symbol-7` | Wappenbaukasten: Blitz | 256 × 256 | transparent | ja |
| `crest-kit/symbol-8` | Wappenbaukasten: Eiche | 256 × 256 | transparent | ja |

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
- `crests/metro-lisbon`: Erfundenes Fußballwappen als Schild, Motiv: yellow tram front over a wave, blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/warsaw-union`: Erfundenes Fußballwappen als Schild, Motiv: crossed river pikes behind a mermaid tail, red and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/danube-fc`: Erfundenes Fußballwappen als Schild, Motiv: stone bridge arch over three river waves, teal and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/rhine-royals`: Erfundenes Fußballwappen als Schild, Motiv: hilltop castle with a small crown, green and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/iberia-elite`: Erfundenes Fußballwappen als Schild, Motiv: charging bull horns around a sun, dark red and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/prague-united`: Erfundenes Fußballwappen als Schild, Motiv: clock tower between two spires, purple and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/mediterraneo-sc`: Erfundenes Fußballwappen als Schild, Motiv: dolphin leaping over a wave, sky blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/channel-fc`: Erfundenes Fußballwappen als Schild, Motiv: lighthouse beam over cliffs, blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/sevilla-sun`: Erfundenes Fußballwappen als Schild, Motiv: blazing sun with an orange blossom, orange and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/alpine-vienna`: Erfundenes Fußballwappen als Schild, Motiv: edelweiss in front of a mountain peak, red and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/roman-legion`: Erfundenes Fußballwappen als Schild, Motiv: legionary helmet with a brush crest, bronze and burgundy. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/london-elite`: Erfundenes Fußballwappen als Schild, Motiv: top hat over two crossed umbrellas, very dark green and silver. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/germania-berlin`: Erfundenes Fußballwappen als Schild, Motiv: standing bear with a football, white and black with a green edge. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/atlas-casablanca`: Erfundenes Fußballwappen als Schild, Motiv: horseshoe arch in front of a mountain range, gold and dark green. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/central-belgrade`: Erfundenes Fußballwappen als Schild, Motiv: fortress wall above two merging rivers, red and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/nordic-star-oslo`: Erfundenes Fußballwappen als Schild, Motiv: north star over a fjord with a longship, cyan and navy. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/french-capital`: Erfundenes Fußballwappen als Schild, Motiv: rooster head in profile with a laurel branch, navy and cream. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/copenhagen-north`: Erfundenes Fußballwappen als Schild, Motiv: swan with a small crown on water, blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/helsinki-ice`: Erfundenes Fußballwappen als Schild, Motiv: polar bear face made of ice crystals, icy blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/benelux-city`: Erfundenes Fußballwappen als Schild, Motiv: windmill with a tulip, orange and dark blue. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/balkan-lions`: Erfundenes Fußballwappen als Schild, Motiv: roaring lion head in front of mountain ridges, crimson and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/scandinavia-red`: Erfundenes Fußballwappen als Schild, Motiv: elk head with large antlers, dark red and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/atlantic-porto`: Erfundenes Fußballwappen als Schild, Motiv: sailing caravel on high waves, blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/alpine-zurich`: Erfundenes Fußballwappen als Schild, Motiv: mountain cable car in front of a snowy peak, dark blue and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/munich-titans`: Erfundenes Fußballwappen als Schild, Motiv: titan carrying a football on his shoulders, red and silver. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/black-sea-athletic`: Erfundenes Fußballwappen als Schild, Motiv: seahorse beside an anchor, slate grey and white. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/celtic-crown`: Erfundenes Fußballwappen als Schild, Motiv: triskele knot under a crown, green and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/glasgow-hoops`: Erfundenes Fußballwappen als Schild, Motiv: thistle in front of horizontal bands, dark green and purple. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/budapest-heroes`: Erfundenes Fußballwappen als Schild, Motiv: winged horse, dark red and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/milan-royal`: Erfundenes Fußballwappen als Schild, Motiv: rearing dragon holding a rose, amber and black. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/lowlands-ajax`: Erfundenes Fußballwappen als Schild, Motiv: crossed spears behind a round shield with a football, red and cream. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `crests/eastern-gate`: Erfundenes Fußballwappen als Schild, Motiv: fortified city gate with a rising sun, purple and gold. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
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
| `newspaper/paper` | Zeitungspapier | 1200 × 1600 | deckend | ja |
| `newspaper/title-photo` | Titelbild | 1200 × 675 | deckend | ja |

Prompts:

- `newspaper/paper`: Leeres, leicht vergilbtes Zeitungspapier mit feiner Faserstruktur, gleichmäßig hell, ohne Schrift und ohne Linien. Darauf muss dunkle Schrift gut lesbar sein.
- `newspaper/title-photo`: Jubelnde Mannschaft von hinten unter Konfetti im Stadion, grobkörniges Schwarz-Weiß wie ein Zeitungsfoto, keine erkennbaren Gesichter, keine Schrift.

## G5 Spielerporträts

Zu sehen in: Kader, Vertragspoker und Auswahl von Talenten.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `players/gk-1` | Torwart, Variante 1 | 512 × 640 | transparent | ja |
| `players/gk-2` | Torwart, Variante 2 | 512 × 640 | transparent | ja |
| `players/gk-3` | Torwart, Variante 3 | 512 × 640 | transparent | ja |
| `players/gk-4` | Torwart, Variante 4 | 512 × 640 | transparent | ja |
| `players/gk-5` | Torwart, Variante 5 | 512 × 640 | transparent | ja |
| `players/gk-6` | Torwart, Variante 6 | 512 × 640 | transparent | ja |
| `players/gk-7` | Torwart, Variante 7 | 512 × 640 | transparent | ja |
| `players/gk-8` | Torwart, Variante 8 | 512 × 640 | transparent | ja |
| `players/gk-9` | Torwart, Variante 9 | 512 × 640 | transparent | ja |
| `players/def-1` | Abwehr, Variante 1 | 512 × 640 | transparent | ja |
| `players/def-2` | Abwehr, Variante 2 | 512 × 640 | transparent | ja |
| `players/def-3` | Abwehr, Variante 3 | 512 × 640 | transparent | ja |
| `players/def-4` | Abwehr, Variante 4 | 512 × 640 | transparent | ja |
| `players/def-5` | Abwehr, Variante 5 | 512 × 640 | transparent | ja |
| `players/def-6` | Abwehr, Variante 6 | 512 × 640 | transparent | ja |
| `players/def-7` | Abwehr, Variante 7 | 512 × 640 | transparent | ja |
| `players/def-8` | Abwehr, Variante 8 | 512 × 640 | transparent | ja |
| `players/def-9` | Abwehr, Variante 9 | 512 × 640 | transparent | ja |
| `players/mid-1` | Mittelfeld, Variante 1 | 512 × 640 | transparent | ja |
| `players/mid-2` | Mittelfeld, Variante 2 | 512 × 640 | transparent | ja |
| `players/mid-3` | Mittelfeld, Variante 3 | 512 × 640 | transparent | ja |
| `players/mid-4` | Mittelfeld, Variante 4 | 512 × 640 | transparent | ja |
| `players/mid-5` | Mittelfeld, Variante 5 | 512 × 640 | transparent | ja |
| `players/mid-6` | Mittelfeld, Variante 6 | 512 × 640 | transparent | ja |
| `players/mid-7` | Mittelfeld, Variante 7 | 512 × 640 | transparent | ja |
| `players/mid-8` | Mittelfeld, Variante 8 | 512 × 640 | transparent | ja |
| `players/mid-9` | Mittelfeld, Variante 9 | 512 × 640 | transparent | ja |
| `players/att-1` | Angriff, Variante 1 | 512 × 640 | transparent | ja |
| `players/att-2` | Angriff, Variante 2 | 512 × 640 | transparent | ja |
| `players/att-3` | Angriff, Variante 3 | 512 × 640 | transparent | ja |
| `players/att-4` | Angriff, Variante 4 | 512 × 640 | transparent | ja |
| `players/att-5` | Angriff, Variante 5 | 512 × 640 | transparent | ja |
| `players/att-6` | Angriff, Variante 6 | 512 × 640 | transparent | ja |
| `players/att-7` | Angriff, Variante 7 | 512 × 640 | transparent | ja |
| `players/att-8` | Angriff, Variante 8 | 512 × 640 | transparent | ja |
| `players/att-9` | Angriff, Variante 9 | 512 × 640 | transparent | ja |

Prompts:

- `players/gk-1`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-2`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-3`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-4`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, short curly black hair, medium brown skin, athletic build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-5`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, long blond hair tied in a bun, fair skin, tall slim build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-6`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, shaved head and full dark beard, dark brown skin, strong build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-7`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, straight black hair with a side parting, East Asian features, compact build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-8`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, red hair and freckles, pale skin, wiry build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/gk-9`: Halbfigur, Torwart mit Handschuhen, gespreizte Arme, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, dreadlocks pulled back with a headband, brown skin, muscular build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-1`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-2`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-3`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-4`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, short curly black hair, medium brown skin, athletic build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-5`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, long blond hair tied in a bun, fair skin, tall slim build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-6`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, shaved head and full dark beard, dark brown skin, strong build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-7`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, straight black hair with a side parting, East Asian features, compact build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-8`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, red hair and freckles, pale skin, wiry build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/def-9`: Halbfigur, Verteidiger, verschränkte Arme, breiter Stand, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, dreadlocks pulled back with a headband, brown skin, muscular build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-1`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-2`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-3`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-4`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, short curly black hair, medium brown skin, athletic build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-5`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, long blond hair tied in a bun, fair skin, tall slim build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-6`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, shaved head and full dark beard, dark brown skin, strong build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-7`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, straight black hair with a side parting, East Asian features, compact build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-8`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, red hair and freckles, pale skin, wiry build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/mid-9`: Halbfigur, Mittelfeldspieler, Ball am Fuß, Blick nach vorn, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, dreadlocks pulled back with a headband, brown skin, muscular build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-1`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 1 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-2`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 2 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-3`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, Variante 3 mit anderer Frisur und Statur, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-4`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, short curly black hair, medium brown skin, athletic build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-5`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, long blond hair tied in a bun, fair skin, tall slim build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-6`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, shaved head and full dark beard, dark brown skin, strong build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-7`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, straight black hair with a side parting, East Asian features, compact build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-8`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, red hair and freckles, pale skin, wiry build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `players/att-9`: Halbfigur, Stürmer, jubelnd mit erhobener Faust, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, dreadlocks pulled back with a headband, brown skin, muscular build, transparenter Hintergrund. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

## G6 Sponsorenlogos

Zu sehen in: Sponsoring im Vereinsgelände und im Büro.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `sponsors/bockwurt-behrens` | Logo Bockwurt Behrens | 512 × 256 | transparent | ja |
| `sponsors/autohaus-rumpel` | Logo Autohaus Rumpel | 512 × 256 | transparent | ja |
| `sponsors/nadidos-basic-deal` | Logo Nadidos Basic Deal | 512 × 256 | transparent | ja |
| `sponsors/dorfsparkasse-kreditprogramm` | Logo Dorfsparkasse Kreditprogramm | 512 × 256 | transparent | ja |
| `sponsors/fupa-tv` | Logo FuPa TV | 512 × 256 | transparent | ja |
| `sponsors/amt-fuer-denkmalschutz` | Logo Amt für Denkmalschutz | 512 × 256 | transparent | ja |
| `sponsors/nadidos-performance-programm` | Logo Nadidos Performance Programm | 512 × 256 | transparent | ja |
| `sponsors/global-energy-drink` | Logo Global Energy Drink | 512 × 256 | transparent | ja |
| `sponsors/transfermarkt-de` | Logo Transfermarkt.de | 512 × 256 | transparent | ja |
| `sponsors/kinoy-to` | Logo Kinoy.To | 512 × 256 | transparent | ja |
| `sponsors/tipicolo` | Logo Tipicolo | 512 × 256 | transparent | ja |
| `sponsors/nadidos-elite` | Logo Nadidos Elite | 512 × 256 | transparent | ja |
| `sponsors/academy-first` | Logo Academy First | 512 × 256 | transparent | ja |
| `sponsors/ironwall-insurance` | Logo IronWall Insurance | 512 × 256 | transparent | ja |
| `sponsors/vereinsheim24` | Logo Vereinsheim24 | 512 × 256 | transparent | ja |
| `sponsors/nadidos-world-class` | Logo Nadidos World Class | 512 × 256 | transparent | ja |
| `sponsors/megastream-global` | Logo MegaStream Global | 512 × 256 | transparent | ja |
| `sponsors/future-stars-foundation` | Logo Future Stars Foundation | 512 × 256 | transparent | ja |
| `sponsors/royal-arena-group` | Logo Royal Arena Group | 512 × 256 | transparent | ja |
| `sponsors/nordlicht-energie` | Logo Nordlicht Energie | 512 × 256 | transparent | ja |
| `sponsors/velora-mobil` | Logo Velora Mobil | 512 × 256 | transparent | ja |
| `sponsors/kronberg-uhren` | Logo Kronberg Uhren | 512 × 256 | transparent | ja |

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

Zu sehen in: Lobby und Kopf der meisten Ansichten.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `moods/lobby` | Lobby | 1600 × 500 | deckend | ja |
| `moods/draft` | Draft | 1600 × 500 | deckend | ja |
| `moods/deadline-day` | Deadline Day | 1600 × 500 | deckend | ja |
| `moods/season-end` | Saisonende | 1600 × 500 | deckend | ja |
| `moods/transfer` | Transfermarkt | 1600 × 500 | deckend | ja |
| `moods/squad` | Kader | 1600 × 500 | deckend | ja |
| `moods/office` | Büro | 1600 × 500 | deckend | ja |
| `moods/table` | Tabelle | 1600 × 500 | deckend | ja |
| `moods/offseason` | Saisonpause und Training | 1600 × 500 | deckend | ja |
| `moods/matchday` | Spieltag | 1600 × 500 | deckend | ja |
| `moods/cup` | Continental Cup | 1600 × 500 | deckend | ja |
| `moods/scouting` | Scouting | 1600 × 500 | deckend | ja |

Prompts:

- `moods/lobby`: Hell erleuchtetes Stadion bei Nacht, Blick vom Spielertunnel auf den Rasen, Flutlicht und leichter Nebel. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/draft`: Dunkler Konferenzraum mit großer Taktikwand und Spielerkarten im Lichtkegel. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/deadline-day`: Nächtliches Vereinsbüro, Uhr kurz vor Mitternacht, klingelnde Telefone, Regen am Fenster. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/season-end`: Leeres Stadion nach dem Abpfiff, Konfetti auf dem Rasen, Abendsonne. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/transfer`: Handschlag zwischen Manager und Berater nachts vor einem Privatjet auf nassem Rollfeld, junger Spieler mit Sporttasche. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/squad`: Moderne Umkleide mit grünen Trikots in Holzspinden, nachdenklicher Trainer auf der Bank. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/office`: Abendliches Vereinsbüro mit Holzschreibtisch und Blick auf das beleuchtete Stadion. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/table`: Erfundene Meistertrophäe aus smaragdgrünem Kristall mit goldenem Fußball, volles Stadion, goldenes Konfetti. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/offseason`: Training bei Sonnenuntergang, Trainer mit Klemmbrett von hinten. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/matchday`: Zwei Mannschaften laufen durch den Tunnel in ein volles Flutlichtstadion. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/cup`: Großer goldener Pokal vor einem Stadion mit Feuerwerk. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `moods/scouting`: Scout im Mantel mit Fernglas auf der Tribüne eines kleinen Platzes in der Dämmerung. Breites Querformat, linke Hälfte ruhig und dunkel für Text. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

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

## G9 Game-Changer-Karten

Zu sehen in: Kartenmeldung, Entscheidungen, Spieltag und Vereinsgelände.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `cards/duschunfall` | Duschunfall | 800 × 600 | deckend | ja |
| `cards/taktischer-vorteil` | Taktischer Vorteil | 800 × 600 | deckend | ja |
| `cards/manndeckung-spezial` | Manndeckung Spezial | 800 × 600 | deckend | ja |
| `cards/gluecksgriff-auf-dem-transfermarkt` | Gluecksgriff auf dem Transfermarkt | 800 × 600 | deckend | ja |
| `cards/taktikfehler` | Taktikfehler | 800 × 600 | deckend | ja |
| `cards/plan-b` | Plan B | 800 × 600 | deckend | ja |
| `cards/farmers-club` | Farmers Club | 800 × 600 | deckend | ja |
| `cards/schlaegerei-am-spielfeldrand` | Schlaegerei am Spielfeldrand | 800 × 600 | deckend | ja |
| `cards/neue-vip-lounge` | Neue VIP-Lounge | 800 × 600 | deckend | ja |
| `cards/laenderspielpause` | Laenderspielpause | 800 × 600 | deckend | ja |
| `cards/berater-dreht-durch` | Berater dreht durch | 800 × 600 | deckend | ja |
| `cards/topstuermer` | Topstuermer | 800 × 600 | deckend | ja |
| `cards/taktiktafel-moment` | Taktiktafel-Moment | 800 × 600 | deckend | ja |
| `cards/lebensmittelvergiftung` | Lebensmittelvergiftung | 800 × 600 | deckend | ja |
| `cards/big-head` | Big Head | 800 × 600 | deckend | ja |
| `cards/dirty-tackle` | Dirty Tackle | 800 × 600 | deckend | ja |
| `cards/platzsturm-beim-heimspiel` | Platzsturm beim Heimspiel | 800 × 600 | deckend | ja |
| `cards/derby-day` | Derby Day | 800 × 600 | deckend | ja |
| `cards/magic-ice-spray` | Magic Ice Spray | 800 × 600 | deckend | ja |
| `cards/neuer-duenger-fuer-das-stadion` | Neuer Duenger fuer das Stadion | 800 × 600 | deckend | ja |
| `cards/pokalpraemie` | Pokalpraemie | 800 × 600 | deckend | ja |
| `cards/zusaetzliches-investment` | Zusaetzliches Investment | 800 × 600 | deckend | ja |
| `cards/steuerhinterziehung` | Steuerhinterziehung | 800 × 600 | deckend | ja |
| `cards/gambling-problems` | Gambling Problems | 800 × 600 | deckend | ja |
| `cards/var` | VAR | 800 × 600 | deckend | ja |
| `cards/captain-wechsel` | Captain-Wechsel | 800 × 600 | deckend | ja |
| `cards/illegaler-jugendtransfer` | Illegaler Jugendtransfer | 800 × 600 | deckend | ja |
| `cards/trainingslager-wunder` | Trainingslager Wunder | 800 × 600 | deckend | ja |
| `cards/rote-karte-fuer-trainer` | Rote Karte fuer Trainer | 800 × 600 | deckend | ja |
| `cards/platzwunde-sprung-gegen-pfosten` | Platzwunde - Sprung gegen Pfosten | 800 × 600 | deckend | ja |
| `cards/beast-mode` | Beast Mode | 800 × 600 | deckend | ja |
| `cards/magen-darm` | Magen-Darm | 800 × 600 | deckend | ja |
| `cards/bonuseinnahmen` | Bonuseinnahmen | 800 × 600 | deckend | ja |
| `cards/pressekonferenz-des-grauens` | Pressekonferenz des Grauens | 800 × 600 | deckend | ja |
| `cards/sieg-oder-spielabbruch` | Sieg oder Spielabbruch | 800 × 600 | deckend | ja |
| `cards/auslaendisches-investment` | Auslaendisches Investment | 800 × 600 | deckend | ja |
| `cards/strafzahlung` | Strafzahlung | 800 × 600 | deckend | ja |
| `cards/mittelfeld-star` | Mittelfeld-Star | 800 × 600 | deckend | ja |
| `cards/kabinenmusik-krise` | Kabinenmusik-Krise | 800 × 600 | deckend | ja |
| `cards/player-walk-in` | Player Walk-In | 800 × 600 | deckend | ja |
| `cards/zu-lang-im-club` | Zu lang im Club | 800 × 600 | deckend | ja |
| `cards/gemeinde-rueckzahlung` | Gemeinde-Rueckzahlung | 800 × 600 | deckend | ja |
| `cards/angriffsverstaerkung` | Angriffsverstärkung | 800 × 600 | deckend | ja |
| `cards/financial-foul-play` | Financial Foul Play | 800 × 600 | deckend | ja |
| `cards/zuschauer-kommen-nicht-mehr` | Zuschauer kommen nicht mehr | 800 × 600 | deckend | ja |
| `cards/olympische-spiele` | Olympische Spiele | 800 × 600 | deckend | ja |
| `cards/fanmarsch-eskaliert-positiv` | Fanmarsch eskaliert positiv | 800 × 600 | deckend | ja |
| `cards/manager-of-the-year` | Manager of the Year | 800 × 600 | deckend | ja |
| `cards/gehirnerschuetterung` | Gehirnerschuetterung | 800 × 600 | deckend | ja |
| `cards/mario-kart-unfall` | Mario-Kart-Unfall | 800 × 600 | deckend | ja |
| `cards/talent-durchbruch` | Talent-Durchbruch | 800 × 600 | deckend | ja |
| `cards/trainingsplatz-gesperrt` | Trainingsplatz gesperrt | 800 × 600 | deckend | ja |
| `cards/jahrhunderttalent-entdeckt` | Jahrhunderttalent entdeckt | 800 × 600 | deckend | ja |
| `cards/neuer-trikotsponsor` | Neuer Trikotsponsor | 800 × 600 | deckend | ja |
| `cards/kabinenansprache-sitzt` | Kabinenansprache sitzt | 800 × 600 | deckend | ja |
| `cards/namensrechte-der-tribuene` | Namensrechte der Tribuene | 800 × 600 | deckend | ja |
| `cards/neue-jugendakademie` | Neue Jugendakademie | 800 × 600 | deckend | ja |
| `cards/sicherheitsluecke-im-konzept` | Sicherheitsluecke im Konzept | 800 × 600 | deckend | ja |

Prompts:

- `cards/duschunfall`: Humorvolles Kartenbild: a footballer in a towel slipping on wet tiles in a team shower room, soap flying through the air. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/taktischer-vorteil`: Humorvolles Kartenbild: a young intern in sunglasses hiding behind a hedge with binoculars and a notepad, spying on a football training session. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/manndeckung-spezial`: Humorvolles Kartenbild: a defender clinging tightly to the back of an annoyed striker, stretched strands of chewing gum between them. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/gluecksgriff-auf-dem-transfermarkt`: Humorvolles Kartenbild: a grinning football manager shaking hands with a confused agent who scratches his head over a pocket calculator. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/taktikfehler`: Humorvolles Kartenbild: a coach in despair in front of a tactics board covered in chaotic tangled arrows. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/plan-b`: Humorvolles Kartenbild: a coach pulling a crumpled piece of paper out of his jacket pocket on the touchline at night, a sly smile. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/farmers-club`: Humorvolles Kartenbild: a farmer on a tractor in a ploughed field, young footballers with a ball popping up out of the furrows like crops. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/schlaegerei-am-spielfeldrand`: Humorvolles Kartenbild: a comic dust cloud of a scuffle on the touchline, arms, a clipboard and a water bottle sticking out. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/neue-vip-lounge`: Humorvolles Kartenbild: a luxurious stadium box with leather armchairs and drinks on a tray, view through glass onto a floodlit pitch. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/laenderspielpause`: Humorvolles Kartenbild: a footballer with a packed suitcase waving goodbye at the club gate, a small aeroplane in the evening sky. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/berater-dreht-durch`: Humorvolles Kartenbild: a wild-eyed football agent in a flashy suit shouting into two phones at once, banknotes flying around him. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/topstuermer`: Humorvolles Kartenbild: a striker with a fierce determined look and glowing eyes, ball at his feet, sparks around his boots. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/taktiktafel-moment`: Humorvolles Kartenbild: an assistant coach drawing three glowing arrows on a tactics board, players behind him amazed. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/lebensmittelvergiftung`: Humorvolles Kartenbild: a footballer with a green face holding his stomach next to a shabby snack stand. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/big-head`: Humorvolles Kartenbild: a vain footballer with a comically oversized head admiring himself on a large screen. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/dirty-tackle`: Humorvolles Kartenbild: a reckless sliding tackle in the mud from a low angle, grass and dirt flying, the opponent jumping over it, no injury. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/platzsturm-beim-heimspiel`: Humorvolles Kartenbild: cheering fans with scarves running across the pitch, a helpless steward in a yellow vest in front. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/derby-day`: Humorvolles Kartenbild: two rival captains staring at each other nose to nose, red smoke on one side and blue smoke on the other. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/magic-ice-spray`: Humorvolles Kartenbild: a team physio spraying glittering magical icy mist onto a footballer's knee, the player looking delighted. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/neuer-duenger-fuer-das-stadion`: Humorvolles Kartenbild: a desperate groundskeeper on a patchy, ruined brown pitch with a wheelbarrow full of fertiliser. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/pokalpraemie`: Humorvolles Kartenbild: a silver cup overflowing with gold coins on the grass of a floodlit stadium. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/zusaetzliches-investment`: Humorvolles Kartenbild: an old savings book and bundles of banknotes discovered in a dusty wall safe, golden light shining out. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/steuerhinterziehung`: Humorvolles Kartenbild: a stern tax inspector with a magnifying glass over stacks of files in a club office, a big burly middle-aged bus driver with a moustache, a driver cap and a far too tight football kit sweating beside him. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/gambling-problems`: Humorvolles Kartenbild: a footballer in a tracksuit sitting gloomily in front of a glowing slot machine in a dark arcade. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/var`: Humorvolles Kartenbild: a referee staring at a pitch-side monitor, his hand on his earpiece, several glowing screens with freeze frames around him. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/captain-wechsel`: Humorvolles Kartenbild: a plain captain's armband being handed from one footballer to another, close-up of the hands, floodlight behind. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/illegaler-jugendtransfer`: Humorvolles Kartenbild: a shady scout in a trench coat with an official document and a rubber stamp in a dim office, a pair of small football boots on the desk. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/trainingslager-wunder`: Humorvolles Kartenbild: footballers sprinting up a sunny mountain meadow at a training camp, a forgotten table tennis table in the background. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/rote-karte-fuer-trainer`: Humorvolles Kartenbild: a referee holding up a red card in front of a furious gesticulating coach in the rain. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/platzwunde-sprung-gegen-pfosten`: Humorvolles Kartenbild: a goalkeeper bumping comically into the goalpost while diving, little stars circling above his head, no blood. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/beast-mode`: Humorvolles Kartenbild: a massive centre-back winning a header high above everyone, roaring, lime green energy glowing around him. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/magen-darm`: Humorvolles Kartenbild: a footballer running in panic towards a toilet door in the stadium corridor, holding his belly. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/bonuseinnahmen`: Humorvolles Kartenbild: a club cash box full of coins and notes next to a turnstile, a happy treasurer counting. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/pressekonferenz-des-grauens`: Humorvolles Kartenbild: a sweating coach behind a forest of microphones, blinding camera flashes in a dark press room. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/sieg-oder-spielabbruch`: Humorvolles Kartenbild: a furious club president in a suit slamming a protest letter onto a referee's desk, a single large die rolling across it. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/auslaendisches-investment`: Humorvolles Kartenbild: a wealthy investor in an elegant coat stepping out of a helicopter on the centre circle with an open briefcase of money. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/strafzahlung`: Humorvolles Kartenbild: a club manager reluctantly handing over banknotes across a counter, a judge's gavel in the foreground. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/mittelfeld-star`: Humorvolles Kartenbild: an elegant midfielder playing a perfect glowing lime green curved pass through a row of opponents. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/kabinenmusik-krise`: Humorvolles Kartenbild: footballers arguing in the dressing room over a big portable speaker, colourful music notes clashing in the air. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/player-walk-in`: Humorvolles Kartenbild: a lone unknown footballer with a sports bag standing in the open door of a cosy clubhouse, bright light behind him. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/zu-lang-im-club`: Humorvolles Kartenbild: an exhausted footballer with sunglasses and a headache at morning training, coffee cup in hand, disco reflections around him. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/gemeinde-rueckzahlung`: Humorvolles Kartenbild: a mayor with a chain of office holding out an open hand in front of a small town hall, a club manager turning his empty pockets inside out. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/angriffsverstaerkung`: Humorvolles Kartenbild: three strikers charging forward side by side towards the viewer, lime green speed lines. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/financial-foul-play`: Humorvolles Kartenbild: a nervous accountant juggling blank paper stacks and coins like a circus act, a stern official in the shadows. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/zuschauer-kommen-nicht-mehr`: Humorvolles Kartenbild: an almost empty rainy stadium stand with one single fan under an umbrella. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/olympische-spiele`: Humorvolles Kartenbild: a grand stadium being extended by cranes at sunset, a burning ceremonial torch in the foreground, no rings. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/fanmarsch-eskaliert-positiv`: Humorvolles Kartenbild: a huge joyful march of fans with green scarves, plain flags and smoke through an old town street. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/manager-of-the-year`: Humorvolles Kartenbild: a proud manager in a suit holding a bronze trophy on a stage in confetti and spotlight. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/gehirnerschuetterung`: Humorvolles Kartenbild: two footballers bumping heads in an aerial duel, comic stars and swirls above them, no blood. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/mario-kart-unfall`: Humorvolles Kartenbild: a footballer slipping on a banana peel in the stadium tunnel, arms flailing. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/talent-durchbruch`: Humorvolles Kartenbild: a young footballer at training with a glowing football hovering above his palm, a sudden moment of insight. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/trainingsplatz-gesperrt`: Humorvolles Kartenbild: a training pitch with a deep crack through the middle, closed off with barriers and warning tape without writing. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/jahrhunderttalent-entdeckt`: Humorvolles Kartenbild: a teenage footballer kicking a ball through an open office window, a contract folder flying off the desk. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/neuer-trikotsponsor`: Humorvolles Kartenbild: a businessman proudly presenting a plain green football shirt with an empty glowing patch on the chest. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/kabinenansprache-sitzt`: Humorvolles Kartenbild: a passionate coach giving a speech in the dressing room, players with clenched fists, the old kit man in tears. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/namensrechte-der-tribuene`: Humorvolles Kartenbild: workers on scaffolding mounting a huge blank illuminated sign on a stadium stand at dusk. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/neue-jugendakademie`: Humorvolles Kartenbild: happy children in green bibs training with new footballs and cones in front of a brand new academy building. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `cards/sicherheitsluecke-im-konzept`: Humorvolles Kartenbild: a wobbly stadium stand held together with barrier tape, a worried steward looking at it. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.

## G10 Mitarbeiter

Zu sehen in: Mitarbeitermarkt und Mitarbeiterliste im Vereinsgelände.

| Datei | Inhalt | Größe | Hintergrund | Vorhanden |
| --- | --- | --- | --- | --- |
| `staff/ellie-captian` | Ellie Captian | 480 × 600 | deckend | ja |
| `staff/mira-cleure` | Mira Cleure | 480 × 600 | deckend | ja |
| `staff/chris-crossower` | Chris Crossower | 480 × 600 | deckend | ja |
| `staff/mae-khit` | Mae Khit | 480 × 600 | deckend | ja |
| `staff/n-ginear` | N. Ginear | 480 × 600 | deckend | ja |
| `staff/goldi-gerr` | Goldi Gerr | 480 × 600 | deckend | ja |
| `staff/kip-das-veres` | Kip Das Veres | 480 × 600 | deckend | ja |
| `staff/lastic-tackle` | Lastic Tackle | 480 × 600 | deckend | ja |
| `staff/chuck-long` | Chuck Long | 480 × 600 | deckend | ja |
| `staff/hugh-gloves` | Hugh Gloves | 480 × 600 | deckend | ja |
| `staff/tara-p-sessions` | Tara P. Sessions | 480 × 600 | deckend | ja |
| `staff/sally-recut` | Sally Recut | 480 × 600 | deckend | ja |
| `staff/colly-flowers` | Colly Flowers | 480 × 600 | deckend | ja |
| `staff/jet-zetter` | Jet Zetter | 480 × 600 | deckend | ja |
| `staff/t-kitaka` | T. Kitaka | 480 × 600 | deckend | ja |
| `staff/roi-surge` | Roi Surge | 480 × 600 | deckend | ja |
| `staff/finn-isher` | Finn Isher | 480 × 600 | deckend | ja |
| `staff/upon-a-wel` | Upon A. Wel | 480 × 600 | deckend | ja |
| `staff/will-lowbawl` | Will Lowbawl | 480 × 600 | deckend | ja |
| `staff/line-upread` | Line Upread | 480 × 600 | deckend | ja |
| `staff/alfie-ness` | Alfie Ness | 480 × 600 | deckend | ja |
| `staff/b-friend` | B. Friend | 480 × 600 | deckend | ja |
| `staff/agil-itty` | Agil Itty | 480 × 600 | deckend | ja |
| `staff/tobanks-o-four` | Tobanks O'Four | 480 × 600 | deckend | ja |
| `staff/mimic-shearer` | Mimic Shearer | 480 × 600 | deckend | ja |
| `staff/tippy-tawway` | Tippy Tawway | 480 × 600 | deckend | ja |
| `staff/bill-bendjmin` | Bill Bendjmin | 480 × 600 | deckend | ja |
| `staff/mark-de-man` | Mark De Man | 480 × 600 | deckend | ja |
| `staff/lacy-strike` | Lacy Strike | 480 × 600 | deckend | ja |
| `staff/dwight-price` | Dwight Price | 480 × 600 | deckend | ja |
| `staff/lev-ellip` | Lev Ellip | 480 × 600 | deckend | ja |

Prompts:

- `staff/ellie-captian`: Halbfigur einer erfundenen Person: woman in her thirties with short dark curls, leadership coach with a plain captain's armband over a blazer, arms crossed, confident. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/mira-cleure`: Halbfigur einer erfundenen Person: woman with dark skin and braided hair, team doctor in a white coat with a stethoscope and a medical bag, warm smile. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/chris-crossower`: Halbfigur einer erfundenen Person: passing coach balancing a football on one hand, glowing pass lines around. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/mae-khit`: Halbfigur einer erfundenen Person: stout cheerful woman with a grey bob, kit manager and trainer with a stack of plain training shirts and a whistle. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/n-ginear`: Halbfigur einer erfundenen Person: sturdy woman with red braids, construction engineer with a white helmet and rolled-up stadium blueprints. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/goldi-gerr`: Halbfigur einer erfundenen Person: glamorous talent recruiter with golden earrings and a gold-trimmed blazer. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/kip-das-veres`: Halbfigur einer erfundenen Person: legendary chief scout in a worn trench coat with binoculars and a thick notebook. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/lastic-tackle`: Halbfigur einer erfundenen Person: wiry defensive coach stretching a resistance band. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/chuck-long`: Halbfigur einer erfundenen Person: long-throw coach with strong arms holding a football behind the head. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/hugh-gloves`: Halbfigur einer erfundenen Person: goalkeeping coach wearing enormous goalkeeper gloves. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/tara-p-sessions`: Halbfigur einer erfundenen Person: athletic young woman with a high ponytail, fitness coach in a tracksuit with a stopwatch, energetic. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/sally-recut`: Halbfigur einer erfundenen Person: severe elderly woman with a tight silver bun, strict finance director with glasses cutting a sheet of paper with large scissors. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/colly-flowers`: Halbfigur einer erfundenen Person: eccentric good-luck coach with a flower in the lapel, two dice in the hand. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/jet-zetter`: Halbfigur einer erfundenen Person: stylish man with dark skin and a short beard, travelling scout with a trolley case and aviator sunglasses, jacket over the shoulder. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/t-kitaka`: Halbfigur einer erfundenen Person: plump man with wild curly blond hair and round red glasses, attacking philosopher coach in a colourful knitted jumper, small glowing triangles of passes around the hands. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/roi-surge`: Halbfigur einer erfundenen Person: young man with slicked-back black hair and East Asian features, smart investment adviser in a pinstripe suit, a rising green line glowing behind. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/finn-isher`: Halbfigur einer erfundenen Person: bald elderly man with a white moustache, finishing coach pointing calmly at the top corner, a target ring with a football. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/upon-a-wel`: Halbfigur einer erfundenen Person: serene woman with long black hair and East Asian features, calm wellbeing coach with a yoga mat, soft light. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/will-lowbawl`: Halbfigur einer erfundenen Person: cunning negotiator with a raised eyebrow holding out one single coin. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/line-upread`: Halbfigur einer erfundenen Person: young woman with a headscarf and round glasses, analyst reading a clipboard with a magnifying glass, tactical dots reflected in the glasses. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/alfie-ness`: Halbfigur einer erfundenen Person: charismatic midfield coach with a silver beard and a flat cap, football under the arm. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/b-friend`: Halbfigur einer erfundenen Person: very large round man with a bushy beard, cheerful team-building coach with arms spread wide for a group hug. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/agil-itty`: Halbfigur einer erfundenen Person: slim young man with South Asian features, nimble agility coach jumping through a rope ladder of light. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/tobanks-o-four`: Halbfigur einer erfundenen Person: tall broad man with dark skin and a grey beard, strict defensive coach in front of two glowing rows of four dots. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/mimic-shearer`: Halbfigur einer erfundenen Person: public relations stylist with hair clippers and a theatrical mask in the hand. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/tippy-tawway`: Halbfigur einer erfundenen Person: sly tactician tipping a large die with one fingertip. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/bill-bendjmin`: Halbfigur einer erfundenen Person: wealthy patron in a tailored suit with a top hat and a walking cane, fan of banknotes. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/mark-de-man`: Halbfigur einer erfundenen Person: man-marking coach with a very focused stare, pointing two fingers from the eyes to the viewer. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/lacy-strike`: Halbfigur einer erfundenen Person: sporty woman with cropped blond hair, striker coach tying the laces of a glowing football boot. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/dwight-price`: Halbfigur einer erfundenen Person: skinny elderly man with big glasses, ticketing manager with a roll of blank tickets and a cash belt. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
- `staff/lev-ellip`: Halbfigur einer erfundenen Person: talent developer climbing a glowing staircase of stars. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.
