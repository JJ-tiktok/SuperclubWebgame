-- Visible catalog texts with real umlauts (ae/oe/ue -> ä/ö/ü).
-- Each update only applies while the old text is unchanged.
UPDATE game_changer_cards SET description = $t$Der Praktikant wurde mit Sonnenbrille und Notizblock beim gegnerischen Training gesehen. Komplett unauffällig. Ein beliebiges Drittel erhält +2.$t$ WHERE content_key = $t$sw_taktischer_vorteil$t$ AND description = $t$Der Praktikant wurde mit Sonnenbrille und Notizblock beim gegnerischen Training gesehen. Komplett unauffaellig. Ein beliebiges Drittel erhaelt +2.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Dein Verteidiger klebt am Stürmer wie Kaugummi unter der Auswechselbank. Wähle einen Verteidiger: pro Stern verliert der Gegner 2 Sterne im Angriff.$t$ WHERE content_key = $t$sw_manndeckung_spezial$t$ AND description = $t$Dein Verteidiger klebt am Stuermer wie Kaugummi unter der Auswechselbank. Waehle einen Verteidiger: pro Stern verliert der Gegner 2 Sterne im Angriff.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Glücksgriff auf dem Transfermarkt$t$ WHERE content_key = $t$good_news_gluecksgriff$t$ AND display_name = $t$Gluecksgriff auf dem Transfermarkt$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Berater hat sich verrechnet, der Spieler merkt es nicht. Der nächste Transfer kostet 10 Mio. weniger.$t$ WHERE content_key = $t$good_news_gluecksgriff$t$ AND description = $t$Der Berater hat sich verrechnet, der Spieler merkt es nicht. Der naechste Transfer kostet 10 Mio. weniger.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Trainer wollte modern spielen lassen. Am Ende stand der Innenverteidiger auf der Zehn. -2 Defence im nächsten Spiel.$t$ WHERE content_key = $t$bad_news_taktikfehler$t$ AND description = $t$Der Trainer wollte modern spielen lassen. Am Ende stand der Innenverteidiger auf der Zehn. -2 Defence im naechsten Spiel.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Trainer zieht einen zerknitterten Zettel aus der Tasche. Plötzlich spielt der Linksverteidiger auf der Zehn. Du darfst deine Aufstellung nach dem Lock nochmal ändern und neu einlocken.$t$ WHERE content_key = $t$sw_plan_b$t$ AND description = $t$Der Trainer zieht einen zerknitterten Zettel aus der Tasche. Ploetzlich spielt der Linksverteidiger auf der Zehn. Du darfst deine Aufstellung nach dem Lock nochmal aendern und neu einlocken.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein örtlicher Landwirt hat beim Pflügen mehr Talente entdeckt als eure komplette Scoutingabteilung. Das Scouting steigt um 1 Level.$t$ WHERE content_key = $t$good_news_farmers_club$t$ AND description = $t$Ein oertlicher Landwirt hat beim Pfluegen mehr Talente entdeckt als eure komplette Scoutingabteilung. Das Scouting steigt um 1 Level.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Schlägerei am Spielfeldrand$t$ WHERE content_key = $t$bad_news_schlaegerei$t$ AND display_name = $t$Schlaegerei am Spielfeldrand$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Staff wollte schlichten und war plötzlich mittendrin. Im nächsten Spiel zählen keine Key-Staff-Boni.$t$ WHERE content_key = $t$bad_news_schlaegerei$t$ AND description = $t$Der Staff wollte schlichten und war ploetzlich mittendrin. Im naechsten Spiel zaehlen keine Key-Staff-Boni.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Logen sind jetzt so bequem, dass Sponsoren freiwillig länger bleiben. +20 Mio.$t$ WHERE content_key = $t$good_news_vip_lounge$t$ AND description = $t$Die Logen sind jetzt so bequem, dass Sponsoren freiwillig laenger bleiben. +20 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Länderspielpause$t$ WHERE content_key = $t$bad_news_laenderspielpause$t$ AND display_name = $t$Laenderspielpause$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der linke Stürmer wurde überraschend nominiert. Nationalstolz schön und gut, aber euch fehlt er im nächsten Spiel.$t$ WHERE content_key = $t$bad_news_laenderspielpause$t$ AND description = $t$Der linke Stuermer wurde ueberraschend nominiert. Nationalstolz schoen und gut, aber euch fehlt er im naechsten Spiel.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Berater hat gelernt, dass man marktgerecht sagen kann, wenn man viel zu teuer meint. Nächste Vertragsverlängerung kostet +10 Mio.$t$ WHERE content_key = $t$bad_news_berater$t$ AND description = $t$Ein Berater hat gelernt, dass man marktgerecht sagen kann, wenn man viel zu teuer meint. Naechste Vertragsverlaengerung kostet +10 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Topstürmer$t$ WHERE content_key = $t$sw_topstuermer$t$ AND display_name = $t$Topstuermer$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Stürmer hat heute diesen Blick. Entweder Hattrick oder rote Karte. Erstmal gibt es +2 Angriff.$t$ WHERE content_key = $t$sw_topstuermer$t$ AND description = $t$Der Stuermer hat heute diesen Blick. Entweder Hattrick oder rote Karte. Erstmal gibt es +2 Angriff.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Co-Trainer malt drei Pfeile auf die Tafel und plötzlich ergibt alles Sinn. +2 auf Defence, Midfield oder Attack im nächsten Spiel.$t$ WHERE content_key = $t$good_news_taktiktafel$t$ AND description = $t$Der Co-Trainer malt drei Pfeile auf die Tafel und ploetzlich ergibt alles Sinn. +2 auf Defence, Midfield oder Attack im naechsten Spiel.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der rechte Stürmer hat am Imbissstand mutig den letzten Mettigel genommen. Er fällt für das nächste Spiel aus.$t$ WHERE content_key = $t$bad_news_lebensmittelvergiftung$t$ AND description = $t$Der rechte Stuermer hat am Imbissstand mutig den letzten Mettigel genommen. Er faellt fuer das naechste Spiel aus.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Co-Trainer nennt es robuste Zweikampfführung. Der Schiedsrichter nennt es bitte verlassen Sie das Vereinsgelände. Verletze einen beliebigen gegnerischen Spieler für den Rest der Saison.$t$ WHERE content_key = $t$sw_dirty_tackle$t$ AND description = $t$Der Co-Trainer nennt es robuste Zweikampffuehrung. Der Schiedsrichter nennt es bitte verlassen Sie das Vereinsgelaende. Verletze einen beliebigen gegnerischen Spieler fuer den Rest der Saison.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Fans wollten Nähe zur Mannschaft zeigen. Leider direkt auf dem Spielfeld. Sicherheitskosten: -10 Mio.$t$ WHERE content_key = $t$bad_news_platzsturm$t$ AND description = $t$Die Fans wollten Naehe zur Mannschaft zeigen. Leider direkt auf dem Spielfeld. Sicherheitskosten: -10 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Derby ist Derby. Taktik, Datenanalyse und Matchplan bleiben draussen. Alle Zusatzeffekte fallen für beide Teams weg: Key Staff, Captain Boost, Secret Weapons.$t$ WHERE content_key = $t$sw_derby_day$t$ AND description = $t$Derby ist Derby. Taktik, Datenanalyse und Matchplan bleiben draussen. Alle Zusatzeffekte fallen fuer beide Teams weg: Key Staff, Captain Boost, Secret Weapons.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Physio sprüht einmal drauf und murmelt: Das ist jetzt wieder gut. Medizinisch fragwürdig, sportlich wertvoll. Ein verletzter Spieler wird geheilt.$t$ WHERE content_key = $t$sw_magic_ice_spray$t$ AND description = $t$Der Physio sprueht einmal drauf und murmelt: Das ist jetzt wieder gut. Medizinisch fragwuerdig, sportlich wertvoll. Ein verletzter Spieler wird geheilt.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Neuer Dünger für das Stadion$t$ WHERE content_key = $t$bad_news_duenger$t$ AND display_name = $t$Neuer Duenger fuer das Stadion$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Rasen sieht aus wie ein Parkplatz nach Rock am Ring. Neuer Dünger muss her: -10 Mio.$t$ WHERE content_key = $t$bad_news_duenger$t$ AND description = $t$Der Rasen sieht aus wie ein Parkplatz nach Rock am Ring. Neuer Duenger muss her: -10 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Pokalprämie$t$ WHERE content_key = $t$good_news_pokalpraemie$t$ AND display_name = $t$Pokalpraemie$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ihr seid im Pokal weitergekommen, weil der Gegner die Trikots vergessen hat. Egal. Prämie ist Prämie. +25 Mio.$t$ WHERE content_key = $t$good_news_pokalpraemie$t$ AND description = $t$Ihr seid im Pokal weitergekommen, weil der Gegner die Trikots vergessen hat. Egal. Praemie ist Praemie. +25 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Zusätzliches Investment$t$ WHERE content_key = $t$good_news_zusaetzliches_investment$t$ AND display_name = $t$Zusaetzliches Investment$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Finanzprüfer hat gefragt, warum der Busfahrer als Linksverteidiger geführt wird. Entlasse Spieler im Wert von 4 Stärkepunkten ohne Ausgleichszahlung.$t$ WHERE content_key = $t$bad_news_steuerhinterziehung$t$ AND description = $t$Der Finanzpruefer hat gefragt, warum der Busfahrer als Linksverteidiger gefuehrt wird. Entlasse Spieler im Wert von 4 Staerkepunkten ohne Ausgleichszahlung.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Mittelfeldspieler wurde häufiger in der Spielo gesehen als im Kraftraum. Er fällt für den Rest der Saison aus.$t$ WHERE content_key = $t$bad_news_gambling_problems$t$ AND description = $t$Ein Mittelfeldspieler wurde haeufiger in der Spielo gesehen als im Kraftraum. Er faellt fuer den Rest der Saison aus.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Drei Minuten Linienprüfung, acht Kameraeinstellungen und am Ende weiss keiner mehr, worum es ging. Beide Spieler müssen das zuletzt gespielte Drittel neu würfeln.$t$ WHERE content_key = $t$sw_var$t$ AND description = $t$Drei Minuten Linienpruefung, acht Kameraeinstellungen und am Ende weiss keiner mehr, worum es ging. Beide Spieler muessen das zuletzt gespielte Drittel neu wuerfeln.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der eigentliche Kapitän hat die Seitenwahl verloren und direkt die Autorität mit abgegeben. Neuer Spielführer, neues Chaos. Ändere deinen Captain Boost nach dem Aufstellungs-Lock.$t$ WHERE content_key = $t$sw_captain_wechsel$t$ AND description = $t$Der eigentliche Kapitaen hat die Seitenwahl verloren und direkt die Autoritaet mit abgegeben. Neuer Spielfuehrer, neues Chaos. Aendere deinen Captain Boost nach dem Aufstellungs-Lock.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Scout hat Geburtsurkunde prüfen als optional verstanden. -20 Mio. Strafe, keine Transfers und kein Scouting in dieser Offseason. Dafür doppelte Trainingseinheiten.$t$ WHERE content_key = $t$bad_news_illegaler_jugendtransfer$t$ AND description = $t$Der Scout hat Geburtsurkunde pruefen als optional verstanden. -20 Mio. Strafe, keine Transfers und kein Scouting in dieser Offseason. Dafuer doppelte Trainingseinheiten.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Im Trainingslager wurde tatsächlich trainiert und nicht nur Tischtennis gespielt. Erhalte eine zusätzliche Trainingseinheit.$t$ WHERE content_key = $t$good_news_trainingslager_wunder$t$ AND description = $t$Im Trainingslager wurde tatsaechlich trainiert und nicht nur Tischtennis gespielt. Erhalte eine zusaetzliche Trainingseinheit.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Rote Karte für Trainer$t$ WHERE content_key = $t$bad_news_rote_karte_trainer$t$ AND display_name = $t$Rote Karte fuer Trainer$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Trainer hat dem Schiedsrichter konstruktives Feedback gegeben. Für das nächste Spiel darf die Aufstellung nicht geändert werden.$t$ WHERE content_key = $t$bad_news_rote_karte_trainer$t$ AND description = $t$Der Trainer hat dem Schiedsrichter konstruktives Feedback gegeben. Fuer das naechste Spiel darf die Aufstellung nicht geaendert werden.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Keeper wollte beim Training besonders motiviert wirken und ist gegen den Pfosten gesprungen. Platzwunde. Fällt ein Spiel aus.$t$ WHERE content_key = $t$bad_news_platzwunde_keeper$t$ AND description = $t$Der Keeper wollte beim Training besonders motiviert wirken und ist gegen den Pfosten gesprungen. Platzwunde. Faellt ein Spiel aus.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Innenverteidiger gewinnt Kopfballduelle, Einwürfe und wahrscheinlich auch Steuerprüfungen. Abwehr +2.$t$ WHERE content_key = $t$sw_beast_mode$t$ AND description = $t$Der Innenverteidiger gewinnt Kopfballduelle, Einwuerfe und wahrscheinlich auch Steuerpruefungen. Abwehr +2.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der rechte Mittelfeldspieler hat das falsche Wasser getrunken. Oder den falschen Döner. Jedenfalls fällt er aus.$t$ WHERE content_key = $t$bad_news_magen_darm$t$ AND description = $t$Der rechte Mittelfeldspieler hat das falsche Wasser getrunken. Oder den falschen Doener. Jedenfalls faellt er aus.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der Trainer sagt auf die Frage zur Taktik nur: Das müssen Sie die Mannschaft fragen. Die Presse liebt es. Ihr nicht. -1 Statuslevel.$t$ WHERE content_key = $t$bad_news_pressekonferenz$t$ AND description = $t$Der Trainer sagt auf die Frage zur Taktik nur: Das muessen Sie die Mannschaft fragen. Die Presse liebt es. Ihr nicht. -1 Statuslevel.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Vereinsführung legt Protest ein. Begründung: Der Ball war komisch, der Wind war unfair und überhaupt. Zwei Versuche mit einem W6 - eine 6 dreht die Niederlage nachträglich in einen Sieg.$t$ WHERE content_key = $t$sw_sieg_oder_spielabbruch$t$ AND description = $t$Die Vereinsfuehrung legt Protest ein. Begruendung: Der Ball war komisch, der Wind war unfair und ueberhaupt. Zwei Versuche mit einem W6 - eine 6 dreht die Niederlage nachtraeglich in einen Sieg.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Ausländisches Investment$t$ WHERE content_key = $t$good_news_auslaendisches_investment$t$ AND display_name = $t$Auslaendisches Investment$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein internationaler Investor hat den Vereinsnamen zwar falsch ausgesprochen, aber die Überweisung war korrekt. +50 Mio.$t$ WHERE content_key = $t$good_news_auslaendisches_investment$t$ AND description = $t$Ein internationaler Investor hat den Vereinsnamen zwar falsch ausgesprochen, aber die Ueberweisung war korrekt. +50 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Plötzlich spielt einer Pässe, die sogar der eigene Trainer versteht. Das Mittelfeld bekommt +2.$t$ WHERE content_key = $t$sw_mittelfeld_star$t$ AND description = $t$Ploetzlich spielt einer Paesse, die sogar der eigene Trainer versteht. Das Mittelfeld bekommt +2.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Mannschaft zerstreitet sich über die Playlist. Deutschrap gegen Ballermann endet taktisch unsauber. -1 auf Defence, Midfield oder Attack im nächsten Spiel.$t$ WHERE content_key = $t$bad_news_kabinenmusik$t$ AND description = $t$Die Mannschaft zerstreitet sich ueber die Playlist. Deutschrap gegen Ballermann endet taktisch unsauber. -1 auf Defence, Midfield oder Attack im naechsten Spiel.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Spieler läuft einfach ins Vereinsheim und fragt, ob hier zufällig noch jemand gebraucht wird. Ziehe kostenlos einen Spieler und verpflichte ihn optional gratis.$t$ WHERE content_key = $t$good_news_player_walk_in$t$ AND description = $t$Ein Spieler laeuft einfach ins Vereinsheim und fragt, ob hier zufaellig noch jemand gebraucht wird. Ziehe kostenlos einen Spieler und verpflichte ihn optional gratis.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Der beste Mittelfeldspieler hat die Mannschaftskasse verwaltet und ist noch immer verkatert. Er fällt für das nächste Spiel aus.$t$ WHERE content_key = $t$bad_news_zu_lang_im_club$t$ AND description = $t$Der beste Mittelfeldspieler hat die Mannschaftskasse verwaltet und ist noch immer verkatert. Er faellt fuer das naechste Spiel aus.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Gemeinde-Rückzahlung$t$ WHERE content_key = $t$bad_news_gemeinde_rueckzahlung$t$ AND display_name = $t$Gemeinde-Rueckzahlung$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Stadt träumt von Olympia und ihr profitiert vom Größenwahn. Das Stadion steigt kostenlos um 1 Level.$t$ WHERE content_key = $t$good_news_olympische_spiele$t$ AND description = $t$Die Stadt traeumt von Olympia und ihr profitiert vom Groessenwahn. Das Stadion steigt kostenlos um 1 Level.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Gehirnerschütterung$t$ WHERE content_key = $t$bad_news_gehirnerschuetterung$t$ AND display_name = $t$Gehirnerschuetterung$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Mittelfeldspieler hat im Kopfballduell gewonnen, aber gegen die Physik verloren. Er fällt für das nächste Spiel aus.$t$ WHERE content_key = $t$bad_news_gehirnerschuetterung$t$ AND description = $t$Ein Mittelfeldspieler hat im Kopfballduell gewonnen, aber gegen die Physik verloren. Er faellt fuer das naechste Spiel aus.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Spieler hat im Training plötzlich verstanden, dass der Ball rund ist. Füge einem beliebigen Spieler +1 Talentstern hinzu.$t$ WHERE content_key = $t$good_news_talent_durchbruch$t$ AND description = $t$Ein Spieler hat im Training ploetzlich verstanden, dass der Ball rund ist. Fuege einem beliebigen Spieler +1 Talentstern hinzu.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Jugendspieler schiesst beim Aufwärmen den Ball durch ein offenes Fenster direkt in die Vertragsmappe. Ziehe ein Talent kostenlos.$t$ WHERE content_key = $t$good_news_jahrhunderttalent$t$ AND description = $t$Ein Jugendspieler schiesst beim Aufwaermen den Ball durch ein offenes Fenster direkt in die Vertragsmappe. Ziehe ein Talent kostenlos.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Ein Sponsor möchte unbedingt auf eure Brust. Hauptsache sichtbar, Hauptsache gross. +30 Mio.$t$ WHERE content_key = $t$good_news_neuer_trikotsponsor$t$ AND description = $t$Ein Sponsor moechte unbedingt auf eure Brust. Hauptsache sichtbar, Hauptsache gross. +30 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Ansprache war so emotional, dass selbst der Zeugwart kurz eingewechselt werden wollte. Bei einem Unentschieden im nächsten Spiel erhältst du +1 auf den entscheidenden Würfelwurf.$t$ WHERE content_key = $t$good_news_kabinenansprache$t$ AND description = $t$Die Ansprache war so emotional, dass selbst der Zeugwart kurz eingewechselt werden wollte. Bei einem Unentschieden im naechsten Spiel erhaeltst du +1 auf den entscheidenden Wuerfelwurf.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Namensrechte der Tribüne$t$ WHERE content_key = $t$good_news_namensrechte_tribuene$t$ AND display_name = $t$Namensrechte der Tribuene$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Gegengerade heisst jetzt offiziell Autohaus-Müller-Erlebniswall. Klingt wild, bringt aber Geld. +10 Mio.$t$ WHERE content_key = $t$good_news_namensrechte_tribuene$t$ AND description = $t$Die Gegengerade heisst jetzt offiziell Autohaus-Mueller-Erlebniswall. Klingt wild, bringt aber Geld. +10 Mio.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Jugendabteilung bekommt endlich mehr als zwei Hütchen und einen platten Ball. Training steigt kostenlos um 1 Level.$t$ WHERE content_key = $t$good_news_jugendakademie$t$ AND description = $t$Die Jugendabteilung bekommt endlich mehr als zwei Huetchen und einen platten Ball. Training steigt kostenlos um 1 Level.$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET display_name = $t$Sicherheitslücke im Konzept$t$ WHERE content_key = $t$bad_news_sicherheitsluecke$t$ AND display_name = $t$Sicherheitsluecke im Konzept$t$;
--> statement-breakpoint
UPDATE game_changer_cards SET description = $t$Die Sicherheitsstandards im Stadion bestehen aus Absperrband und Hoffnung. Stadion-Einkommen zählt diese Saison nur als Level 1.$t$ WHERE content_key = $t$bad_news_sicherheitsluecke$t$ AND description = $t$Die Sicherheitsstandards im Stadion bestehen aus Absperrband und Hoffnung. Stadion-Einkommen zaehlt diese Saison nur als Level 1.$t$;
--> statement-breakpoint
UPDATE club_templates SET vibe = $t$Moderne, fliessende Synergie-Farbe für perfekte Kaderchemie.$t$ WHERE id = $t$apex_river$t$ AND vibe = $t$Moderne, fliessende Synergie-Farbe fuer perfekte Kaderchemie.$t$;
--> statement-breakpoint
UPDATE club_templates SET vibe = $t$Leidenschaft, Risiko und Würfelmagie in tiefem Karmesinrot.$t$ WHERE id = $t$crimson_cape$t$ AND vibe = $t$Leidenschaft, Risiko und Wuerfelmagie in tiefem Karmesinrot.$t$;
--> statement-breakpoint
UPDATE club_templates SET vibe = $t$Sattes Akademie-Grün für Ausbildung, Entwicklung und junge Toptalente.$t$ WHERE id = $t$golden_meadow$t$ AND vibe = $t$Sattes Akademie-Gruen fuer Ausbildung, Entwicklung und junge Toptalente.$t$;
--> statement-breakpoint
UPDATE club_templates SET vibe = $t$Cleaner, korporativer Look für kühle Strategie, Struktur und Professionalität.$t$ WHERE id = $t$vanguard$t$ AND vibe = $t$Cleaner, korporativer Look fuer kuehle Strategie, Struktur und Professionalitaet.$t$;
