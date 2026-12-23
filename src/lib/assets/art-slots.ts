/**
 * Every graphic the game can show, with file name, size and prompt. The game
 * draws its own version while a file is missing (see components/game/art), so
 * graphics can be added one by one. docs/grafik-assets.md is generated from this
 * list: `npm run assets:doc`.
 */
import { SPONSOR_DEALS } from "@/lib/lobby/sponsor-deals";
import { getSeasonSponsorOptions } from "@/lib/lobby/superclub2";
import { CUP_CREST_MOTIFS, EXTRA_PORTRAIT_LOOKS, GAME_CHANGER_MOTIFS, STAFF_MOTIFS } from "./card-motifs";
import { ART_FILES } from "./manifest.generated";

export type ArtSlot = {
  /** Path below public/assets, without file extension. */
  id: string;
  title: string;
  width: number;
  height: number;
  transparent: boolean;
  prompt: string;
};

export type ArtGroup = { id: string; title: string; where: string; slots: ArtSlot[] };

/** "Apex River United" → "apex-river-united"; the same rule names the files. */
export function toArtSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Public URL of a graphic, or null while the file does not exist. */
export function getArtSrc(id: string): string | null {
  return ART_FILES[id] ?? null;
}

const STYLE =
  "Stil: moderne, klare Fußball-Illustration, kräftige Flächen, feine Lichtkanten, dunkles Grün und Limette als Grundstimmung. Keine Schrift, keine echten Marken, Vereine oder Personen.";

const CRESTS: Array<{ name: string; motif: string; colors: string }> = [
  { name: "Apex River United", motif: "Berggipfel über einem geschwungenen Fluss", colors: "Vereinsfarbe des bisherigen Wappens" },
  { name: "Blackwood Athletic", motif: "dunkle Tanne und gekreuzte Äste", colors: "Vereinsfarbe des bisherigen Wappens" },
  { name: "Crimson Cape FC", motif: "Klippe mit Leuchtturm und wehendem Umhang", colors: "Karmesinrot und Weiß" },
  { name: "FC Dynamo Draft", motif: "Blitz in einem Zahnrad", colors: "Vereinsfarbe des bisherigen Wappens" },
  { name: "Golden Meadow United", motif: "Ähre vor aufgehender Sonne", colors: "Gold und Dunkelgrün" },
  { name: "Vanguard FC", motif: "Helm mit Speerspitze", colors: "Vereinsfarbe des bisherigen Wappens" },
  { name: "Desert Falcons", motif: "Falke im Sturzflug vor einer Düne", colors: "#d97706 und Sand" },
  { name: "Harbor Town", motif: "Anker und Hafenkran", colors: "#9333ea und Weiß" },
  { name: "Ironvale Athletic", motif: "Amboss und Hammer", colors: "#dc2626 und Stahlgrau" },
  { name: "Lakeside Rovers", motif: "Segelboot auf Wellen", colors: "#0891b2 und Weiß" },
  { name: "Mountain United", motif: "drei schneebedeckte Gipfel", colors: "#16a34a und Weiß" },
  { name: "Northbridge City", motif: "Hängebrücke unter einem Stern", colors: "#2563eb und Weiß" },
];

export const CREST_SYMBOLS = ["Löwe", "Adler", "Stern", "Krone", "Wolf", "Flamme", "Blitz", "Eiche"];
const POSITIONS = [
  { id: "gk", label: "Torwart", pose: "Torwart mit Handschuhen, gespreizte Arme" },
  { id: "def", label: "Abwehr", pose: "Verteidiger, verschränkte Arme, breiter Stand" },
  { id: "mid", label: "Mittelfeld", pose: "Mittelfeldspieler, Ball am Fuß, Blick nach vorn" },
  { id: "att", label: "Angriff", pose: "Stürmer, jubelnd mit erhobener Faust" },
];
const BASE_PORTRAITS = 3;
export const PORTRAITS_PER_POSITION = BASE_PORTRAITS + EXTRA_PORTRAIT_LOOKS.length;

/** One scene per level; the index is the level minus 1. */
const BUILDINGS: Array<{ id: string; label: string; scenes: string[] }> = [
  {
    id: "training",
    label: "Training",
    scenes: ["abgenutzter Rasenplatz mit Holzhütte", "gepflegter Platz mit flachem Kabinengebäude", "Trainingszentrum mit verglastem Kraftraum", "Leistungscampus mit geschwungener Trainingshalle"],
  },
  {
    id: "scouting",
    label: "Scouting",
    scenes: ["Holzhütte mit altem Kombi und Fernglas", "Backsteinhaus mit Satellitenschüssel", "verglastes Büro mit Beobachtungsturm", "Glasturm mit leuchtender Weltkugel"],
  },
  { id: "medical", label: "Medizin-Zentrum", scenes: ["kleine Praxis mit weißem Transporter", "Sportklinik mit zwei Etagen", "Sportkrankenhaus mit Therapiebecken und Dachgarten"] },
  { id: "analytics", label: "Analyse-Zentrum", scenes: ["Containerbüro mit Bildschirmen", "dunkler Kubus mit Bildschirmwand hinter Glas", "facettierter Glasbau mit leuchtendem Spielfeld-Hologramm"] },
  { id: "youth-academy", label: "Nachwuchsleistungszentrum", scenes: ["kleines Backsteinhaus mit Jugendplatz", "Internat mit zwei Jugendplätzen", "Campus aus Holz und Glas mit Halle und drei Plätzen"] },
  { id: "construction-yard", label: "Bauhof", scenes: ["offene Werkhalle mit Bagger, Kran und Baumaterial"] },
];

const SPONSOR_NAMES = [
  ...new Set([...Object.values(SPONSOR_DEALS).map((deal) => deal.display_name), ...getSeasonSponsorOptions(8).map((option) => option.name)]),
];

export const ART_GROUPS: ArtGroup[] = [
  {
    id: "G1",
    title: "Wappen",
    where: "Kopfzeile, Tabelle, Spieltag, Zeitung",
    slots: [
      ...CRESTS.map((crest) => ({
        id: `crests/${toArtSlug(crest.name)}`,
        title: `Wappen ${crest.name}`,
        width: 512,
        height: 512,
        transparent: true,
        prompt: `Fußballwappen als Schild, Motiv: ${crest.motif}. Farben: ${crest.colors}. Frontal, mittig, füllt 90 % der Fläche, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. ${STYLE}`,
      })),
      ...Object.entries(CUP_CREST_MOTIFS).map(([name, motif]) => ({
        id: `crests/${toArtSlug(name)}`,
        title: `Wappen ${name}`,
        width: 512,
        height: 512,
        transparent: true,
        prompt: `Erfundenes Fußballwappen als Schild, Motiv: ${motif}. Frontal, mittig, auch bei 32 Pixeln gut erkennbar, transparenter Hintergrund. Darf keinem echten Vereinswappen ähneln. ${STYLE}`,
      })),
      ...CREST_SYMBOLS.map((symbol, index) => ({
        id: `crest-kit/symbol-${index + 1}`,
        title: `Wappenbaukasten: ${symbol}`,
        width: 256,
        height: 256,
        transparent: true,
        prompt: `Einfarbig weißes Wappensymbol: ${symbol}. Nur Silhouette mit wenigen Innenlinien, mittig, transparenter Hintergrund. Das Spiel legt es auf einen Schild in der Vereinsfarbe eigener Clubs.`,
      })),
    ],
  },
  {
    id: "G2",
    title: "Stadion in vier Ausbaustufen",
    where: "Vereinsgelände",
    slots: ["kleiner Sportplatz mit Holztribüne", "Stadion mit zwei überdachten Tribünen", "geschlossenes Stadion mit vier Tribünen", "riesige Arena mit leuchtendem Dach"].map(
      (scene, index) => ({
        id: `stadium/level-${index + 1}`,
        title: `Stadion Stufe ${index + 1}`,
        width: 1600,
        height: 600,
        transparent: false,
        prompt: `${scene}, Abendstimmung mit Flutlicht, leicht erhöhte Ansicht von schräg vorn, gleicher Standort und gleiche Kamera in allen vier Bildern, unten ruhige dunkle Fläche für Text. ${STYLE}`,
      }),
    ),
  },
  {
    id: "G3",
    title: "Pokale",
    where: "Trophäenschrank, Zeitung",
    slots: [
      { id: "trophies/league", title: "Meisterschale", prompt: "Silberne Meisterschale mit Limettenakzent" },
      { id: "trophies/cup", title: "Continental Cup", prompt: "Hoher goldener Henkelpokal mit Weltkugel" },
      { id: "trophies/best-manager", title: "Bester Manager", prompt: "Bronzene Statuette: Taktiktafel mit Trillerpfeife auf Sockel" },
    ].map((slot) => ({ ...slot, width: 512, height: 512, transparent: true, prompt: `${slot.prompt}, frontal, mittig, transparenter Hintergrund. ${STYLE}` })),
  },
  {
    id: "G4",
    title: "Superclub Zeitung",
    where: "Chronik und Saisonende",
    slots: [
      {
        id: "newspaper/paper",
        title: "Zeitungspapier",
        width: 1200,
        height: 1600,
        transparent: false,
        prompt: "Leeres, leicht vergilbtes Zeitungspapier mit feiner Faserstruktur, gleichmäßig hell, ohne Schrift und ohne Linien. Darauf muss dunkle Schrift gut lesbar sein.",
      },
      {
        id: "newspaper/title-photo",
        title: "Titelbild",
        width: 1200,
        height: 675,
        transparent: false,
        prompt: "Jubelnde Mannschaft von hinten unter Konfetti im Stadion, grobkörniges Schwarz-Weiß wie ein Zeitungsfoto, keine erkennbaren Gesichter, keine Schrift.",
      },
    ],
  },
  {
    id: "G5",
    title: "Spielerporträts",
    where: "Kader, Vertragspoker und Auswahl von Talenten",
    slots: POSITIONS.flatMap((position) =>
      Array.from({ length: PORTRAITS_PER_POSITION }, (_, index) => ({
        id: `players/${position.id}-${index + 1}`,
        title: `${position.label}, Variante ${index + 1}`,
        width: 512,
        height: 640,
        transparent: true,
        prompt: `Halbfigur, ${position.pose}, neutrales graues Trikot, Gesicht nur als stilisierte Silhouette, ${EXTRA_PORTRAIT_LOOKS[index - BASE_PORTRAITS] ?? `Variante ${index + 1} mit anderer Frisur und Statur`}, transparenter Hintergrund. ${STYLE}`,
      })),
    ),
  },
  {
    id: "G6",
    title: "Sponsorenlogos",
    where: "Sponsoring im Vereinsgelände und im Büro",
    slots: SPONSOR_NAMES.map((name) => ({
      id: `sponsors/${toArtSlug(name)}`,
      title: `Logo ${name}`,
      width: 512,
      height: 256,
      transparent: true,
      prompt: `Erfundenes Firmenlogo „${name}“: einfaches Zeichen links, Schriftzug rechts, zwei Farben, gut lesbar auf dunklem Grund, transparenter Hintergrund. Darf keiner echten Marke ähneln.`,
    })),
  },
  {
    id: "G7",
    title: "Stimmungsbilder",
    where: "Lobby und Kopf der meisten Ansichten",
    slots: [
      { id: "moods/lobby", title: "Lobby", prompt: "Hell erleuchtetes Stadion bei Nacht, Blick vom Spielertunnel auf den Rasen, Flutlicht und leichter Nebel" },
      { id: "moods/draft", title: "Draft", prompt: "Dunkler Konferenzraum mit großer Taktikwand und Spielerkarten im Lichtkegel" },
      { id: "moods/deadline-day", title: "Deadline Day", prompt: "Nächtliches Vereinsbüro, Uhr kurz vor Mitternacht, klingelnde Telefone, Regen am Fenster" },
      { id: "moods/season-end", title: "Saisonende", prompt: "Leeres Stadion nach dem Abpfiff, Konfetti auf dem Rasen, Abendsonne" },
      { id: "moods/transfer", title: "Transfermarkt", prompt: "Handschlag zwischen Manager und Berater nachts vor einem Privatjet auf nassem Rollfeld, junger Spieler mit Sporttasche" },
      { id: "moods/squad", title: "Kader", prompt: "Moderne Umkleide mit grünen Trikots in Holzspinden, nachdenklicher Trainer auf der Bank" },
      { id: "moods/office", title: "Büro", prompt: "Abendliches Vereinsbüro mit Holzschreibtisch und Blick auf das beleuchtete Stadion" },
      { id: "moods/table", title: "Tabelle", prompt: "Erfundene Meistertrophäe aus smaragdgrünem Kristall mit goldenem Fußball, volles Stadion, goldenes Konfetti" },
      { id: "moods/offseason", title: "Saisonpause und Training", prompt: "Training bei Sonnenuntergang, Trainer mit Klemmbrett von hinten" },
      { id: "moods/matchday", title: "Spieltag", prompt: "Zwei Mannschaften laufen durch den Tunnel in ein volles Flutlichtstadion" },
      { id: "moods/cup", title: "Continental Cup", prompt: "Großer goldener Pokal vor einem Stadion mit Feuerwerk" },
      { id: "moods/scouting", title: "Scouting", prompt: "Scout im Mantel mit Fernglas auf der Tribüne eines kleinen Platzes in der Dämmerung" },
    ].map((slot) => ({
      ...slot,
      width: 1600,
      height: 500,
      transparent: false,
      prompt: `${slot.prompt}. Breites Querformat, linke Hälfte ruhig und dunkel für Text. ${STYLE}`,
    })),
  },
  {
    id: "G8",
    title: "Gebäude in Ausbaustufen",
    where: "Ausbaukarten im Vereinsgelände",
    slots: [
      ...BUILDINGS.flatMap((building) =>
        building.scenes.map((scene, index) => ({ id: `buildings/${building.id}-${index + 1}`, title: `${building.label} Stufe ${index + 1}`, scene })),
      ),
      { id: "buildings/plot", title: "Leerer Bauplatz", scene: "abgesteckter, leerer Bauplatz mit Schubkarre" },
    ].map(({ id, scene, title }) => ({
      id,
      title,
      width: 960,
      height: 540,
      transparent: false,
      prompt: `${scene}, gleiche Landschaft, Abendstimmung und Malweise wie die Stadionbilder, gleiche Kamera in allen Stufen eines Gebäudes, Gebäude mittig und ganz sichtbar. ${STYLE}`,
    })),
  },
  {
    id: "G9",
    title: "Game-Changer-Karten",
    where: "Kartenmeldung, Entscheidungen, Spieltag und Vereinsgelände",
    slots: Object.entries(GAME_CHANGER_MOTIFS).map(([name, motif]) => ({
      id: `cards/${toArtSlug(name)}`,
      title: name,
      width: 800,
      height: 600,
      transparent: false,
      prompt: `Humorvolles Kartenbild: ${motif}. Ein klarer Blickfang, füllt das ganze Bild, ohne Rahmen. ${STYLE}`,
    })),
  },
  {
    id: "G10",
    title: "Mitarbeiter",
    where: "Mitarbeitermarkt und Mitarbeiterliste im Vereinsgelände",
    slots: Object.entries(STAFF_MOTIFS).map(([name, motif]) => ({
      id: `staff/${toArtSlug(name)}`,
      title: name,
      width: 480,
      height: 600,
      transparent: false,
      prompt: `Halbfigur einer erfundenen Person: ${motif}. Freundliche Karikatur, Kopf ganz sichtbar, unscharfes dunkelgrünes Stadion dahinter. ${STYLE}`,
    })),
  },
];

/** Stable small number from a name, e.g. to give a player always the same portrait. */
export function pickVariant(seed: string, count: number) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % count;
}
