import type { GameView } from "@/components/game/lib/dashboard-helpers";

export type ViewGuideSection = {
  id: string;
  label: string;
  description: string;
};

export type ViewGuideConfig = {
  title: string;
  summary: string;
  tips?: string[];
  sections?: ViewGuideSection[];
};

export const VIEW_GUIDES: Record<GameView, ViewGuideConfig> = {
  dashboard: {
    title: "Dashboard",
    summary:
      "Dein zentraler Spielstand: Saisonfortschritt, Finanzen auf einen Blick und der nächste Schritt. Nach Saisonende siehst du hier auch die Auswertung.",
    tips: [
      "Markiere dich als Fertig, wenn du deine Aufgaben der Saisonpause erledigt hast.",
      "Letztplatzierter der Managerwertung kann einen Comeback-Bonus wählen (Trainingslager, Finanzspritze oder Game-Changer).",
      "Der Host setzt die Phase fort, sobald alle Manager bereit sind.",
    ],
  },
  office: {
    title: "Büro",
    summary:
      "Hier triffst du die Entscheidungen der Saisonpause: Vorstandsziel, Verträge deiner Stars, Talente und Saisonsponsor. Offene Pflichtaufgaben stehen auch in deiner Aufgabenliste.",
    tips: [
      "Spieler ab 4 Sternen haben Verträge über drei Saisons. Schwächere Spieler verlängern von selbst.",
      "Verlängern kostet 20, 40 oder 70 Mio. € (4, 5 oder 6 Sterne). Die zweite in derselben Pause kostet das Doppelte, die dritte das Dreifache.",
      "Lässt du einen Star ziehen, bieten alle anderen Manager verdeckt. Du bekommst die Hälfte des Höchstgebots.",
      "Das Vorstandsziel kannst du ändern, bis die Saisonpause endet.",
    ],
    sections: [
      { id: "board", label: "Vorstandsziel", description: "Ziel für die kommende Saison" },
      { id: "contracts", label: "Verträge", description: "Verlängern oder ziehen lassen" },
      { id: "poker", label: "Vertragspoker", description: "Verdeckte Gebote auf freie Stars" },
      { id: "talents", label: "Talente", description: "Auswahl aus dem Nachwuchszentrum" },
      { id: "season-sponsor", label: "Saisonsponsor", description: "Geld für eine Saison" },
    ],
  },
  chronicle: {
    title: "Chronik",
    summary:
      "Alle Titel dieser Runde und, in Superclub 2.0, die Zeitungen der gespielten Saisons.",
    sections: [
      { id: "trophies", label: "Trophäenschrank", description: "Titel aller Manager" },
      { id: "papers", label: "Superclub Zeitung", description: "Rückblick auf jede Saison" },
    ],
  },
  grounds: {
    title: "Vereinsgelände",
    summary:
      "Verwalte Finanzen, Investments, Sponsoring, Personal und Game-Changer. In der Saisonpause kannst du hier bis zu zwei Investitionen tätigen.",
    tips: [
      "Stadion- und Facility-Upgrades wirken auf Einnahmen und Endgame-Features.",
      "Sponsorenverträge sind prestigebasiert und laufen über mehrere Saisons.",
    ],
    sections: [
      { id: "finance", label: "Finanzen", description: "Kontostand und Saisonprognose" },
      { id: "facilities", label: "Anlagen", description: "Training, Scouting, Stadion & Endgame" },
      { id: "sponsoring", label: "Sponsoring", description: "Verträge und Prämien" },
      { id: "staff", label: "Personalmarkt", description: "Trainer & Staff-Karten" },
      { id: "game-changer", label: "Game-Changer", description: "Karten und aktive Effekte" },
    ],
  },
  squad: {
    title: "Kaderübersicht",
    summary:
      "Sieh deinen eigenen Kader und die Teams der anderen Manager. Wechsle zwischen Clubs, um Stärken, Verletzungen und Transferoptionen zu vergleichen.",
    tips: [
      "Manager-Angebote sind in der Saisonpause möglich.",
      "Archetypes werden weiter unten im Detail erklärt.",
    ],
    sections: [
      { id: "hub", label: "Übersicht", description: "Eigener Kader auf einen Blick" },
      { id: "archetypes", label: "Archetypes", description: "Symbol-Duelle im Angriff" },
      { id: "roster", label: "Kaderliste", description: "Spielerkarten und Angebote" },
    ],
  },
  lineup: {
    title: "Aufstellung",
    summary:
      "Stelle dein Team per Drag & Drop auf, wähle einen Captain und prüfe Gegner-Infos. Vor dem Spieltag musst du deine Aufstellung bestätigen.",
    tips: [
      "Ohne eigenen Torwart wird automatisch Given (1 Stern) eingesetzt.",
      "Captain-Boost gilt nur für die Zone des gewählten Spielers.",
    ],
    sections: [
      { id: "captain", label: "Captain", description: "Boost-Spieler wählen" },
      { id: "intel", label: "Gegner-Intel", description: "Analytics & gegnerisches Lineup" },
      { id: "board", label: "Board", description: "Spieler auf Positionen ziehen" },
    ],
  },
  matchday: {
    title: "Spieltagsübersicht",
    summary:
      "Dein Spiel steht oben: Aufstellung bestätigen, dann gegen CPU-Teams selbst simulieren oder gegen Manager jedes Drittel freigeben.",
    tips: [
      "Gegen CPU-Teams kannst du nach dem Bestätigen sofort simulieren.",
      "Geheimwaffen setzt du in deiner Spielkarte vor dem Anpfiff ein.",
    ],
    sections: [
      { id: "overview", label: "Übersicht", description: "Spieltag und Status" },
      { id: "fixtures", label: "Dein Spiel", description: "Aufstellung bestätigen und spielen" },
      { id: "secret-weapons", label: "Geheimwaffen", description: "Match-Boni einsetzen" },
    ],
  },
  transfer: {
    title: "Transfermarkt",
    summary:
      "Kaufe Spieler aus dem Pool und verwalte Manager-zu-Manager-Angebote. Der Markt ist primär in der Saisonpause aktiv.",
    tips: [
      "Eingehende Angebote kannst du annehmen, ablehnen oder kontern.",
      "Ausgehende Angebote laufen bis zur Annahme oder zum Saisonstart.",
      "Abwerbung unzufriedener Spieler: pro Saison nur ein Angebot an jeden anderen Verein (ein Zielspieler).",
      "Lehnt der Gegner ab, sitzt der Spieler die kommende Saison gesperrt auf der Bank.",
    ],
    sections: [
      { id: "pool", label: "Markt", description: "Verfügbare Spieler" },
      { id: "poaching", label: "Abwerbung", description: "Unzufriedene Spieler anderer Vereine" },
      { id: "poach-incoming", label: "Eingehend", description: "Abwerbungsanfragen an dich" },
      { id: "poach-outgoing", label: "Ausgehend", description: "Deine Abwerbungsanfragen" },
      { id: "incoming", label: "Eingehend", description: "Manager-Angebote an dich" },
      { id: "outgoing", label: "Ausgehend", description: "Deine Manager-Angebote" },
    ],
  },
  table: {
    title: "Tabelle",
    summary:
      "Liga- und Managerwertung: kosmetische Ligatabelle, Rang nach Siegpunkten (Manager-Spiele), Stufen aus Kader + Siegpunkte sowie Positionsboard.",
    tips: [
      "Manager-Rang bestimmt Prämien und Sponsoring-Optionen.",
      "Letzter in der Managerwertung verliert 3 Prestige, darf aber einen Comeback-Bonus in der Saisonpause wählen (außer bei 2x in Folge Letzter).",
      "Die Ligatabelle spiegelt Match-Ergebnisse der Saison wider.",
    ],
    sections: [
      { id: "positions", label: "Positionsboard", description: "Prestige-Zonen" },
      { id: "managers", label: "Managerwertung", description: "Score und Rang" },
      { id: "league", label: "Ligatabelle", description: "Spieltagspunkte" },
    ],
  },
  training: {
    title: "Training",
    summary:
      "Trainiere Spieler mit Würfeln in der Saisonpause. Jeder Versuch kann Sterne erhöhen — begrenzt durch Trainingslevel und Kapazität.",
    tips: [
      "Höhere Trainingsstufen erlauben mehr Versuche und stärkere Steigerungen.",
      "Verletzte Spieler können nicht trainiert werden.",
    ],
    sections: [
      { id: "center", label: "Trainingszentrum", description: "Kapazität und Kosten" },
      { id: "squad", label: "Kadertraining", description: "Spieler auswählen & würfeln" },
      { id: "log", label: "Protokoll", description: "Letzte Trainingsergebnisse" },
    ],
  },
  scouting: {
    title: "Scouting",
    summary:
      "Ziehe Scouting-Karten parallel zu anderen Managern, kaufe Talente oder passe. Alle Karten müssen aufgelöst sein, bevor die Phase endet.",
    tips: [
      "Scouting-Kapazität hängt vom Scouting-Level ab.",
      "Kaufpreise und Kaderlimit prüfen vor dem Zugreifen.",
    ],
    sections: [
      { id: "network", label: "Netzwerk", description: "Kapazität und Status" },
      { id: "draws", label: "Kartenziehen", description: "Neue Talente entdecken" },
      { id: "progress", label: "Fortschritt", description: "Offene Züge aller Clubs" },
    ],
  },
  deadline: {
    title: "Deadline Day",
    summary:
      "Live-Auktionen am Deadline Day: biete auf Spieler, passe oder warte auf deinen Zug. Der Host steuert den Ablauf der Runden.",
    tips: [
      "Gebote werden auf volle Millionen gerundet.",
      "Bei Gleichstand entscheidet die Kaderstärke.",
    ],
    sections: [
      { id: "overview", label: "Übersicht", description: "Auktionsrunde & Budget" },
      { id: "active", label: "Aktive Auktion", description: "Gebote abgeben" },
      { id: "list", label: "Alle Auktionen", description: "Status aller Lose" },
    ],
  },
  draft: {
    title: "Draft",
    summary:
      "Wähle zu deinem Zug einen Spieler aus dem Draft-Pool. Die Reihenfolge rotiert pro Runde — baue deinen Startkader auf.",
    tips: [
      "Beachte Positionsbedarf und Chemie-Links für dein Start-XI.",
      "Der Draft endet nach der festgelegten Pick-Anzahl.",
    ],
    sections: [
      { id: "board", label: "Draft-Board", description: "Aktuelle Runde & Picks" },
      { id: "pool", label: "Spielerpool", description: "Verfügbare Karten" },
      { id: "history", label: "Historie", description: "Bisherige Züge" },
    ],
  },
  continental: {
    title: "Continental Cup",
    summary:
      "Das Pokalturnier in geraden Saisons. Bestätige deine Aufstellung, spiele deine Runde und verfolge den Bracket — Prämien ab dem Halbfinale.",
    tips: [
      "16er-Cup: Alle Manager sind dabei. Der beste Manager der Liga startet gegen einen schwachen, der letzte gegen einen starken Gegner. Die CPU-Teams richten sich nach euren Kadern.",
      "Ältere Spielstände: 32 Teams, nur Clubs ab Mittlerem Tabellenplatz nehmen teil.",
      "Bei Unentschieden gibt es Elfmeterschießen: Du wählst verdeckt 5 Schussecken und 5 Ecken für deinen Torwart.",
      "Falsche Torwartecke = Tor. Richtige Ecke = Duell: Sterne plus Würfel, bei Gleichstand hält der Torwart. Nach 5 Schüssen geht es mit zufälligen Ecken weiter, bis einer vorn liegt.",
      "CPU-Spiele werden automatisch simuliert, sobald deine Runde abgeschlossen ist.",
    ],
    sections: [
      { id: "match", label: "Dein Spiel", description: "Aufstellung bestätigen & spielen" },
      { id: "status", label: "Status", description: "Runde und Prämien" },
      { id: "bracket", label: "Turnierbaum", description: "Alle Paarungen" },
    ],
  },
  hall_of_fame: {
    title: "Hall of Fame",
    summary:
      "Ranglisten für Vereinslegenden, Trainingshelden und die größte Entwicklung seit Beitritt — für deinen Verein und die ganze Liga.",
    tips: [
      "Trainingshelden zählen nur echte Training-Sterne, nicht Game-Changer.",
      "Eigene Spielernamen erscheinen hier genauso wie im Kader.",
    ],
    sections: [
      { id: "own", label: "Mein Verein", description: "Deine persönlichen Legenden" },
      { id: "league", label: "Liga", description: "Beste Spieler aller Manager" },
    ],
  },
  prestige: {
    title: "Prestige",
    summary:
      "Das Prestige-Rennen: Wer das Prestige-Ziel oder 2 Siege im Continental Cup erreicht, löst die finale Saison aus. Unter „So sammelst du Prestige“ findest du alle Quellen.",
    tips: [
      "Philosophien wählst du in der Lobby vor dem Draft.",
      "Im Prestige-Rennen kannst du pro Club die vergebenen Punkte aufklappen.",
      "Im Continental Cup zählt nur die höchste erreichte Runde.",
      "Mit Saisonlimit oder wenn der Host die letzte Saison einleitet, endet das Spiel auch ohne erreichtes Ziel.",
    ],
    sections: [
      { id: "rules", label: "Punktequellen", description: "Wie du Prestige sammelst" },
      { id: "race", label: "Prestige-Rennen", description: "Fortschritt und Aufschlüsselung" },
      { id: "philosophy", label: "Philosophie", description: "Dein Langzeitziel" },
      { id: "history", label: "Historie", description: "Deine vergebenen Punkte" },
    ],
  },
  game_end: {
    title: "Spielende",
    summary:
      "Die finale Saison ist vorbei. Hier siehst du den Sieger und die endgültige Prestige-Wertung aller Manager.",
    tips: [
      "Bei Gleichstand entscheiden Continental-Cup-Siege, Tabellenplatz und Vereinsname.",
      "Über Prestige kannst du die detaillierte Punktehistorie einsehen.",
    ],
    sections: [
      { id: "winner", label: "Sieger", description: "Gewinner des Prestige-Rennens" },
      { id: "ranking", label: "Endstand", description: "Finale Prestige-Rangliste" },
    ],
  },
  settings: {
    title: "Einstellungen",
    summary:
      "Spielinfos, Feature-Toggles und Host-Aktionen. Nur der Host kann Lobby-Regeln ändern oder das Spiel löschen.",
    tips: [
      "Feature-Flags gelten für alle Manager im Raum.",
      "Änderungen an Toggles wirken ab der nächsten relevanten Phase.",
    ],
  },
};

export function getViewGuide(view: GameView): ViewGuideConfig {
  return VIEW_GUIDES[view];
}

export function filterVisibleSections(
  sections: ViewGuideSection[] | undefined,
  hiddenSectionIds: string[] = [],
): ViewGuideSection[] {
  if (!sections?.length) {
    return [];
  }
  const hidden = new Set(hiddenSectionIds);
  return sections.filter((section) => !hidden.has(section.id));
}
