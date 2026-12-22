/** Writes docs/grafik-assets.md from the slots in src/lib/assets/art-slots.ts. */
import { writeFileSync } from "node:fs";
import { ART_GROUPS, getArtSrc } from "@/lib/assets/art-slots";

const total = ART_GROUPS.reduce((sum, group) => sum + group.slots.length, 0);
const lines = [
  "# Grafik-Assets",
  "",
  `Diese Liste nennt alle ${total} Grafiken, für die das Spiel einen Platz hat. Sie entsteht aus \`src/lib/assets/art-slots.ts\` (\`npm run assets:doc\`).`,
  "",
  "## So kommt eine Grafik ins Spiel",
  "",
  "1. Datei unter `public/assets/` mit genau diesem Namen ablegen, zum Beispiel `public/assets/crests/vanguard-fc.webp`.",
  "2. Erlaubt sind `.webp`, `.png`, `.svg` und `.jpg`. Am besten WebP: Wappen und Pokale unter 60 KB, breite Bilder unter 250 KB.",
  "3. `npm run dev` oder `npm run build` erkennt die Datei von selbst. Bei laufendem Server einmal `npm run assets:manifest` ausführen.",
  "",
  "Solange eine Datei fehlt, zeichnet das Spiel eine eigene einfache Fassung. Die Grafiken können also einzeln dazukommen.",
  "",
  "Empfohlene Reihenfolge: Wappen, Pokale, Stadion, Zeitung, Stimmungsbilder, Spielerporträts, Sponsorenlogos.",
  "",
];
for (const group of ART_GROUPS) {
  lines.push(`## ${group.id} ${group.title}`, "", `Zu sehen in: ${group.where}.`, "", "| Datei | Inhalt | Größe | Hintergrund | Vorhanden |", "| --- | --- | --- | --- | --- |");
  for (const slot of group.slots) {
    lines.push(`| \`${slot.id}\` | ${slot.title} | ${slot.width} × ${slot.height} | ${slot.transparent ? "transparent" : "deckend"} | ${getArtSrc(slot.id) ? "ja" : "nein"} |`);
  }
  lines.push("", "Prompts:", "");
  for (const slot of group.slots) lines.push(`- \`${slot.id}\`: ${slot.prompt}`);
  lines.push("");
}
writeFileSync("docs/grafik-assets.md", lines.join("\n"));
console.log(`docs/grafik-assets.md: ${total} Grafiken`);
