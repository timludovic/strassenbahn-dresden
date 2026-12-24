# Straßenbahn Dresden – Der Simulator

Ein detailverliebter 2D-Pixelart-Straßenbahn-Simulator für das Dresdner Netz – komplett im Browser, ohne Build-Werkzeuge, ohne Server.

Du übernimmst einen Kurs der Linie 1 (und elf weiterer DVB-Linien) in Hin- oder Rückrichtung, hältst den Fahrplan, quittierst die Sifa, bedienst Türen und Rollstuhlrampe, stellst Weichen selbst, achtest auf die Straßenbahn-Signale (Fs), rangierst nach einem Fehler zurück – und grüßt unterwegs die Kolleginnen und Kollegen. In der Geschichte **„Sechs Schichten“** fährst du vom ersten Tag im Depot bis Heiligabend; danach geht es frei auf jeder Linie und in beiden Richtungen weiter.

## Spielen

Einfach `game.html` über einen beliebigen Webserver ausliefern (die Streckendaten werden per HTTP geladen); die Wurzel `index.html` leitet dorthin weiter:

```bash
python3 -m http.server 3002
# danach http://localhost:3002/game.html öffnen
```

itch.io-Paket: `release/linie-1-itch.zip` (HTML-Spiel; im Zip-Wurzelverzeichnis heißt der Einstiegspunkt `index.html`, im Quellordner `game.html`). Das Zip ist Build-Ausgabe und deshalb nicht im Repo – neu bauen mit `python3 tools/itch_build.py`. Store-Text und Upload-Notizen stehen in `release/README-ITCH.md`.

## Netzkarte (ganze Stadt)

`assets/world/tiles/` enthält das komplette Straßenbahnnetz als Korridor-Kacheln: 228 Zellen à
600 m, 1.984 × 1.984 px (1 m = 3,2 px), nur der Streifen ±70 m links/rechts der Gleise, alles
andere dunkel. Dazu `manifest.json` und die Übersicht `assets/world/city-overview.jpg`.

```bash
python3 tools/geo/city_tiles.py     # fehlende Kacheln holen + rendern (wiederaufsetzbar)
python3 tools/geo/city_overview.py  # Übersicht aus allen Kacheln neu bauen
python3 tools/geo/corridor.py       # Korridor-Maske für die Innenstadtkarte
```

## Geschichte: Sechs Schichten

Eine kleine Kampagne führt in sechs Schichten durch den Dresdner Alltag: vom ersten Tag im
Depot über Regen, Hitze, Nacht und Eingleisigkeit bis zur letzten Fahrt an Heiligabend.
Leitstelle Berger, Kollege Tino und die Stammfahrgastin Frau Nowak begleiten die Fahrten.

| # | Schicht | Linie | Abschnitt | Vorgaben |
| --- | --- | --- | --- | --- |
| 1 | Die erste Schicht | 1 | Prohlis → S-Bahnhof Dobritz | alle Halte, pünktlich, unfallfrei |
| 2 | Regen | 1 | Karcherallee → Altmarkt | alle Halte, pünktlich, Stimmung ≥ 65, unfallfrei |
| 3 | Hitzefrei | 3 | Postplatz → Albertplatz | alle Halte, pünktlich, Motor unter 98 °C, unfallfrei |
| 4 | Die letzte Bahn | 8 | Postplatz → Hauptbahnhof | alle Halte, pünktlich, kein Rotlicht, 2× klingeln, unfallfrei |
| 5 | Eingleisig | 7 | Weixdorf → Karl-Marx-Straße | alle Halte, pünktlich, keine falsche Weiche, unfallfrei |
| 6 | Heiligabend | 1 | Postplatz → Koreanischer Platz | alle Halte, pünktlich, Stimmung ≥ 70, unfallfrei (Doppeltraktion) |

Start im Startbild über **GESCHICHTE**. Jede Schicht beginnt mit einem Briefing und
Funksprüchen unterwegs und endet an der Zielhaltestelle mit der Auswertung. Gewertet wird
sie, wenn die Zielhaltestelle bedient, alle vorgesehenen Halte angefahren und kein Unfall
passiert ist; die übrigen Vorgaben bringen Bonuspunkte. Geschaffte Schichten schalten die nächste frei,
Bestwert und Fortschritt liegen in `localStorage` (`tramdd.story`). Die Schichten sind Abschnitte der echten Linien; Wetter, Uhrzeit und
Fahrzeug sind vorgegeben, alle anderen Einstellungen bleiben unverändert. **R** startet die
laufende Schicht neu, **Esc** schließt Kapitelauswahl oder Briefing. Nach der letzten Schicht
kannst du mit **EINRÜCKEN** noch in den Betriebshof fahren und den Wagen abrüsten.

## Spiel (game.html)

**Startbildschirm:** Titelbild mit Linienwahl (1–4, 6–13), Richtungswahl (**HINFAHRT** oder **RÜCKFAHRT** mit den beiden Endstellen), großem **FAHRT STARTEN** sowie **GESCHICHTE**, **FAHRSCHULE**, **STATISTIK**, **GARAGE** und den Einstellungen (Sifa, Wetter, Zeit, Zug, Kamera, Ansagen, Geräusch, Andrang). Dazu kommen Tastenhinweise, Karriere, Fortschritt löschen und die Version. Die gewählte Richtung wird gespeichert.

Querformat (16:9-Bühne, letterboxed) im Pixelstil: gezeichnet wird auf einer Leinwand mit
192×108 als Grundmaßstab, die je nach Bildschirmgröße 2× bis 3× aufgelöst wird (384×216 bis
576×324); per CSS `image-rendering: pixelated` wird scharf hochskaliert, sodass ein Pixel etwa
4 CSS-Pixel groß bleibt. Das HUD hat harte Kanten und Pixelfont-Optik. Welt und HUD bleiben grob
gepixelt – feinere Umrisse, Klötzchenbäume und das dunkle Gleisbett mit zwei hellen Schienen.

Farben: leuchtende Wiese (`#a2dd6c`) als Grund, sattgrüne Parks, warme Sandsteinbauten in sechs Tönen,
helle Straßen mit cremefarbenen Bürgersteigen, kräftig blaues Wasser, weiße Schienen.

Fahrzeugtypen mit eigener Physik: **NGT6DD** (28 m, 2 Teile, 1,95 m/s², 70 km/h), **NGT D8DD**
(33 m, 3, 1,72 m/s², 70), **NGT DXDD** (38 m, 3, 1,55 m/s², 65), **NGT D12DD** (45 m, 4,
1,38 m/s², 60) sowie der freischaltbare **Tatra T4D** (29 m, 2, 1,62 m/s², 62) ab 3000
Karrierepunkten – Umschalten mit **1**–**5** oder dem Typknopf in der Leiste. Kurze Wagen ziehen
besser, lange rollen träger und bremsen später. Der Zoom folgt der Fahrzeuglänge, der Wagen füllt die
Höhe also immer. Die eigene Bahn trägt ein Design aus der Garage, fremde Bahnen tragen die Farbe ihrer Linie.

**Doppeltraktion** (Startbild → Zug → DOPPEL): zwei Wagen mit 1,4 m Kupplungsabstand, zusammen
länger, schwerer und träger – der Zoom passt sich an. Die Wahl bleibt in `localStorage` gespeichert.

**Garage und Designs:** Über **GARAGE** im Startbild, den Knopf **GAR** rechts oder **H** öffnet
der Betriebshof die Garage mit acht Entwürfen für die eigene Bahn: DVB Gelb, Linienfarbe
(Cremeweiß mit dem Band der gewählten Linie), Elfenbein-Rot, Elbflorenz, Nachtlinie,
Weihnachtsbahn, Silberpfeil und Elbtal Grün. Jedes Design zeigt eine Vorschau und ändert Farben
und Muster der Wagen; die Wahl gilt sofort, auch für die Doppeltraktion, und bleibt gespeichert.

**Alle Linien 1–4 und 6–13** (also ohne 5) sind fahrbar, jede auf ihrem echten Gleisverlauf:

- Strecken: `assets/world/lines.json` – für jede Linie ein `chain` aus OSM-Gleisen, per Dijkstra
  zwischen den Haltestellen geroutet (`tools/geo/lines_build.py`), 11,7–33,2 km, 26–66 Halte mit
echten Namen.
- Karte je Linie: `assets/game/map_<linie>.json` (`tools/geo/game_map_lines.py`), Korridor ±110 m
  um die Strecke: Gebäude, Straßen, Grün, Wasser, Bäume. Lange Wege mit weit auseinanderliegenden
  Knoten werden segmentweise geprüft, damit keine Straße im Korridor ausfällt. Straßen bekommen
  erst alle Ränder und dann alle Füllungen – so bleiben keine dunklen Trennlinien an Kreuzungen.
  Das Fahrgleis zeichnet das Spiel selbst, dadurch ist die eigene Schiene lückenlos. Die Karte ist
  mit Leben gefüllt: Dächer mit First, Gauben oder Innenhof und Schlagschatten, cremefarbene
  Bürgersteige, gestrichelte Mittellinien auf breiten Straßen, Straßenbäume, Park- und Hofbäume,
  Wiesen mit Grasbüscheln und Blumen, parkende Autos am Fahrbahnrand und Fußgänger auf den
  Gehwegen. Die Minimap zeigt die Linie mit allen Halten, Start und Ziel, Wahrzeichen und Raster.
- Linienwahl: Linienknopf oben links oder die Knopfreihe im Startbildschirm; dort wird auch die Richtung gewählt.
- **Richtung wählbar:** Jede Linie ist in beiden Richtungen fahrbar – z. B. Linie 7 Weixdorf → Pennrich oder Pennrich → Weixdorf. Halte, Zielansage, Zielanzeige, Bahnsteige, eingleisige Abschnitte und Wahrzeichen werden für die Rückrichtung mitgespiegelt; die Geschichte fährt immer in ihrer festgelegten Richtung.
- Wahrzeichen: `assets/game/landmarks.json` (erzeugt mit `python3 tools/geo/game_landmarks.py` aus
  den OSM-Cache-Daten und `tools/geo/landmarks_extra.json`) – 20 Dresdner Wahrzeichen an ihrer
  echten Lage: Frauenkirche, Zwinger, Semperoper, Hauptbahnhof, Albertplatz, Blaues Wunder,
  Augustusbrücke, Albertbrücke, Großer Garten, Goldener Reiter, Residenzschloss, Yenidze,
  Kulturpalast, Gläserne Manufaktur, Bahnhof Neustadt, Rudolf-Harbig-Stadion, Neues Rathaus,
  Kreuzkirche, Hygiene-Museum (mit weiter Sichtweite) und Marienbrücke. Was nahe am Gleis liegt,
  zeichnet das Spiel (Dach- und Grundrisse, Brücken, Brunnen, Statue, Baumreihen); kommt man
  vorbei, blinkt eine Karte mit Name, Richtung und Abstand ein, am Gleis steht ein braunes Schild,
  die Minimap markiert das Wahrzeichen, und ein goldener Zeiger am Bildrand zeigt auf weit
  entfernte Wahrzeichen (Semperoper, Frauenkirche, Großer Garten) in Blickrichtung. Jedes zählt
  einmal; in der Abrechnung steht „Wahrzeichen x/y“.

Die Kamera sitzt am Wagen, dreht mit der Fahrtrichtung und hält den Zug senkrecht in der Bildmitte
über die ganze freie Höhe – in der Kurve dreht sich die Stadt um ihn herum, der Zug biegt sich
dabei über die Gleise. Die vierte Ansicht (**VOGEL**) hängt stattdessen dicht über dem Führerhaus:
14 m Bildhöhe, der Blick von oben auf Dach und Fahrerstand, das Gleis voraus füllt fast die ganze
Höhe – deutlich näher am Boden als Verfolg oder Führerstand.

**Rechtsverkehr:** Der eigene Wagen läuft immer auf dem rechten Gleis der Fahrtrichtung, Gegenbahnen
kommen auf dem linken Gleis entgegen (Gleisabstand 4 m, damit man es im Pixelbild sieht).

**Ampeln an Bahn/Kfz-Kreuzungen:** Jede Kreuzung zwischen Strasse und Tramgleis hat
eine eigene Steuerung fuer den Autoverkehr. Die Autos haben an jeder Zufahrt eine
Rot-Gruen-Ampel und eine Haltlinie vor dem Gleisbereich; die Bahn hat Vorrang.
Kommt der Zug in Reichweite (so frueh, dass jedes Auto noch sicher bremsen oder die
Kreuzung verlassen kann), endet Auto-Gruen sofort. Vor der Bahn-Freigabe liegen drei
Sekunden Raeumzeit, und der Zug bekommt erst Gruen, wenn kein Auto und kein
Querverkehr mehr auf den Gleisen ist. Autos, die zu spaet zum Bremsen sind, fahren
bei Rot durch; die Bahn wartet, bis auch sie das Gleis verlassen haben. Autos fahren
nur ein, wenn hinter dem Gleis Platz ist, halten Abstand zum Vordermann und fahren
rechts; so bleibt die Kreuzung frei. Ist keine Bahn in der Naehe, bekommen wartende
Autos nach der Raeumzeit Gruen. An grossen Kreuzungen zeigt die Strassenbahn-Ampel
(Formen statt Farben, mit Erkennungsplatte „A“) die Freigabe; an kleineren Kreuzungen gilt dieselbe
Autosteuerung, die Bahn muss dort nicht halten. Strassen, die den Gleisbereich ohne
eigene signalisierte Zufahrt beruehren (z. B. Parallelstrassen oder Stichstrassen
am Gleis), bleiben fuer den Autoverkehr gesperrt. Autos, die mit
der Front auf dem Gleis stehen, fahren auf die Klingel weiter. Die moegliche Wartezeit
ist im Fahrplan eingeplant (`planAt`, 8 s je signalisierter Kreuzung).

**Licht und Leben:** Laternen entlang der Straßen, beleuchtete Fenster, Leuchten an Bahnsteigen und
Werbeflächen, Signale, Auto-Ampeln, Weichenlaternen (grün/rot) und blinkende Baken an Baustellen
und Engstellen leuchten additiv in der Nacht; Wahrzeichen werden angestrahlt, eigene und fremde
Züge fahren mit Scheinwerferkegel und Schlusslicht, Autos und Querverkehr mit Licht. An jeder
Haltestelle stehen zusätzlich Werbetafel, Fahrscheinautomat, Bank und Fahrradständer, dazu
Wartende und ein schlendernder Passant. Die Weichen sitzen dichter aneinander (etwa 880–1560 m)
und es fahren mehr Gegenbahnen, damit unterwegs mehr zu beobachten und zu prüfen ist.

**Echte eingleisige Abschnitte:** Wo in OSM nur ein Tramgleis liegt (Außenäste der Linien 1, 4, 7, 8,
13), ist auch im Spiel nur ein Gleis verlegt; beide Richtungen teilen es sich. An den Enden stehen
Einfahrsignale (senkrechter Balken = frei, liegender = Gegenbahn im Abschnitt). Kommt eine
Gegenbahn, wartet man vor der
Einfahrt, die Gegenbahn hält draußen am Signal; nach der Durchfahrt gibt es +40. Berechnet aus den
echten OSM-Gleisen mit `python3 tools/geo/single_track.py` (schreibt `single` in `lines.json`).

- Fahren: **Fahrschalter links** (hoch = Strom, Mitte = 0, runter = Bremse, bleibt stehen) in
  Stufen von 0/25/50/75/100 % – oder W/↑ / S/↓. Türen: Knopf **TÜREN** rechts oder D/Leertaste
  (nur im Stand). 1–5 Typ, R neu, +/− bzw. Mausrad Zoom, P Pause, **H** Garage. **F** Sifa, **K** Klingel,
  **G** Sanden, **C** Kamera, **V** Foto, **M** Ansagen, **B** rangieren, **7–0** Türen Wagen 1–4.
- **Fahrmotor-Thermik**: Dauervollgas wird bestraft. Die Motortemperatur steht oben als **MOT**-Chip
  (Start je nach Wetter 20–34 °C). Ab 65 % Leistung heizt der Motor, Fahrstufe 4 mit rund 1,2 °C/s,
  Fahrstufe 3 nur noch leicht. Ab 94 °C drosselt die Steuerung die Leistung (Anzeige gelb,
  Motorgehäuse rot umrandet), ab 102 °C schaltet der Thermoschutz ab: Zwangsbremsung, Hebel fällt
  auf 0, −60 Punkte, und erst unter 84 °C gibt es wieder Strom. Fahrstufe 2 (50 %) ist thermisch
  stabil und kühlt mit rund 0,7 °C/s ab; nach einer Abschaltung sind es 2,8 °C/s – die Zwangspause
  ist also schnell vorbei.
  Am Ende steht die Höchsttemperatur im Fahrbericht.
- **Fahrplan**: jede Fahrt hat eine Sollzeit (8,2 s pro 100 m plus 14 s je Halt). Oben läuft die
  Abweichung mit (±25 s grün, bis ±60 s gelb, darüber rot); pünktliche Halte geben +30, am Ende
  zählt die Restabweichung bis +240 und die Fahrgaststimmung bis +200.
- **Sifa**: alle 40 s quittieren (Knopf **SIFA** oder F), sonst Zwangsbremsung bis zum Stillstand und
  Punkteverlust. Der Knopf zählt sichtbar herunter und wird unter 8 s rot. Im Startbild unter
  **Sifa → AUS** abschaltbar, wenn man ohne Wachsamkeitskontrolle fahren möchte (dann steht im HUD
  „SIFA AUS“).
- **Fahrgeräusch**: ein tiefes Brummen, das mit Tempo und Fahrstufe steigt (Web Audio, abschaltbar
  unter **Geräusch → AUS** im Startbild).
- **Klingel**: der Dresdner Zweiklang („ding-dong“) über den Knopf **KLL** rechts oder **K** –
  Fußgänger und Radfahrer auf den Gleisen treten zurück (+20), Autos fahren zügig über die
  Kreuzung. Sobald vorn jemand kreuzt, blinkt oben rechts „KLINGEL xx m“; ein Druck reicht, bevor
  der Wagen heran ist. Der rote Hinweis „AUTO xx m“ warnt vor einem Auto auf den Gleisen. Autos
  sind echte Verkehrsteilnehmer: Wer nicht bremst, fährt ihnen hinein – wer klingelt, schickt sie
  vom Gleis. Steht der Zug vor einem Auto, räumt es nach kurzer Zeit selbst die Kreuzung.
- **Türen pro Wagen**: **TÜREN** öffnet nur die Wagen, die am Bahnsteig stehen; mit **W1–W4**
  (Tasten **7–0**) lassen sich einzelne Wagen öffnen und schließen. Ein Wagen neben dem Bahnsteig
  ist im HUD orangefarben umrandet – seine Tür zu öffnen kostet 25 Punkte.
- **Geschichte „Sechs Schichten“**: sechs kurze, zusammenhängende Fahrten mit Briefing,
  Funksprüchen, Zielvorgaben und Auswertung – vom ersten Tag bis Heiligabend. Der Fortschritt
  wird gespeichert, jede geschaffte Schicht schaltet die nächste frei.
- **Fahrschule**: im Startbild **FAHRSCHULE** – sechs Schritte von Anfahren über Klingel, Sifa,
  Zielbremsen und Türen bis zur Weiche; am Ende gibt es 200 Punkte.
- **Verkehr und Fahrgäste**: Autos fahren auf den Straßen aus den OSM-Daten, kreuzen die Gleise
  und sind echte Hindernisse – ein Zusammenstoß kostet Punkte und Stimmung. Mehr Gegenbahnen
  kommen entgegen, Fahrgäste warten sichtbar am Bahnsteig und laufen animiert zur Tür.
- **Sanden** (Knopf oder G): 4 s mehr Grip gegen Schleudern bei Regen, Laub und Schnee.
- **Türen mit Störung**: ein Zwischenfall lässt die Türen nur noch mit 45 % Geschwindigkeit laufen;
  wer während des Fahrgastwechsels schließt, blockiert die Türen und muss warten.
- **Haltestellen mit Fahrgästen**: Bahnsteig, Wartehäuschen, Haltestellenschild und wartende
  Passagiere werden gezeichnet. Türen öffnen → Fahrgäste steigen aus und ein (+8 pro Zugestiegenem,
  +100 für den Halt), die Anzahl an Bord steht im HUD.
- **Ampeln (Form statt Farbe)**: Straßenbahn-Ampeln im Dresdner Stil – dunkles Gehäuse, weiße
  Formen: liegender Balken = Halt, senkrechter Balken = Fahrt, Schräge = Abzweig nach links/rechts.
  Sie stehen an jeder Haltestelle (Abfahrtsignal: Halt solange Türen offen) und an den großen
  Straßenkreuzungen; an großen Kreuzungen fordert die „A“-Platte die Bahn an, die Ampel gibt sie
  aber erst nach der Räumzeit frei. Quert ein Auto oder Radler, zeigt die Ampel Halt. Die Anzeige steht auch im HUD mit Entfernung;
  über Halt zu fahren kostet 50 Punkte, freie Fahrt gibt 5.
- **Eingleisig und Engstellen**: echte eingleisige Strecken aus den OSM-Gleisen (ein Gleis, Signale
  an beiden Enden) und dazu eingleisige Baustellenabschnitte mit Absperrung. Kommt eine Gegenbahn,
  bremst das Spiel sanft vor der Einfahrt ab, die Gegenbahn wartet draußen, dann geht es weiter (+40).
- **Weichen von Hand**: Vor jeder Weiche zeigt das HUD Entfernung und Richtung (◀/▶). Mit den
  Knöpfen **◀ ▶** unten oder **Z**/**X** stellen. Falsch gestellt → der Wagen rollt ins Stumpfgleis
  (−80); dort **RANGIEREN** (Knopf oder B), der Wagen setzt langsam zurück, die Weiche wird richtig
  gestellt, dann geht es weiter. Richtig gestellt → +30.
- **Baustellen**: sperren einen Halt, im HUD steht dann „Halt entfällt“, Türen bleiben zu.
- **Querverkehr** an Kreuzungen: Autos und Radler kreuzen das Gleis – rechtzeitig bremsen. Wer
  trotzdem auffährt, bekommt eine Warnung und −80; das Auto wird aus dem Weg gesetzt und
  blockiert die Strecke nicht, sondern taucht weiter hinten wieder auf.
- **Vorrangschaltung**: an Haltestellen- und Weichensignalen schaltet die Leitstelle bei Annäherung
  auf Fahrt (HUD „VORRANG“); an Kreuzungen gilt die Ampelphase.
- **Wetter, Nacht und Nebel** (Startbild): Sonne, Regen, Schnee, Laub und Nebel ändern Grip und
  Sicht; nachts fährt der Scheinwerferkegel mit, Regen und Schnee liegen als Partikel über der Stadt.
- **Fahrgaststimmung**: sauberes Anfahren, pünktliche Halte und die Rampe heben sie, Rempler,
  verpasste Halte und Zusammenstöße senken sie; der Balken oben rechts zeigt sie.
- **Rampe**: an nicht barrierefreien Haltestellen fragt das Spiel beim Öffnen nach der Rampe
  (+10, mehr Zustimmung); ohne Rampe bleiben Fahrgäste draußen.
- **Ansagen im Dresdner Stil** (Startbild oder TON-Knopf): Beim Anfahren spricht eine deutsche Frauenstimme – wie in den DVB-Bahnen – „Nächste Haltestelle: …“ mit den echten Umstiegshinweisen („Umsteigemöglichkeiten zu den Linien …“, am Hauptbahnhof „Übergang zum Fern- und Regionalverkehr“, bei S-Bahnhöfen „Übergang zur S-Bahn“); am Endhalt folgt „Endhaltestelle. Bitte alle aussteigen.“ Die Texte kommen zur Laufzeit aus der Browser-Sprachsynthese, weil Originalaufnahmen der DVB nicht frei verfügbar sind (die DVB nutzt seit 2020 selbst Sprachsynthese).
- **Entscheidungen**: Bei Vorfällen hält das Spiel an und bietet zwei Wege an – ohnmächtiger
  Fahrgast (Notruf +60 oder weiterfahren), Fundsache (abgeben +50 oder einstecken), Schwarzfahrer
  (lösen lassen +30 oder raussetzen), Kind ohne Begleitung (Leitstelle rufen +60 oder aussteigen
  lassen) und Andrang an der Tür (warten +30 oder sofort schließen) – mit Folgen für Punkte und
  Stimmung.
- **Anschlusssicherung**: An bis zu drei Haltestellen je Linie bittet die Leitstelle, auf eine
  Anschlusslinie zu warten. Der Chip oben zeigt die Wartezeit; mit offenen Türen am Bahnsteig
  stehen bleiben, bis sie abläuft (+60, +5 Stimmung, zählt für Aufträge). Vorbeifahren oder mit
  geschlossenen Türen weiterfahren kostet 30 Punkte und 5 Stimmung.
- **Veranstaltungsverkehr (Andrang)**: Im Startbild unter **Andrang** wählbar: AUTO, AUS, STADION
  (Heimspiel am Rudolf-Harbig-Stadion) oder MARKT (Altmarkt). Bei Andrang warten an den
  betroffenen Halten deutlich mehr Fahrgäste, es stehen Fahnen, Fans oder Marktstände am Gleis,
  die Ansage weist darauf hin, und ein bedienter Andrang-Halt gibt +60 und Stimmung. Fällt ein
  solcher Halt aus, sinkt die Stimmung.
- **Tagesaufträge**: Jede freie Fahrt stellt drei wechselnde Aufträge (z. B. 3× klingeln, einmal
  sanden, Anschluss halten, kein Rotlicht, alle Halte pünktlich, Stimmung ≥ 75). Sie stehen in der
  Auftragszeile unter der Kopfzeile, haken sich mit Fortschritt ab und bringen am Ende Extrapunkte.
- **Einrückfahrt**: Am Ende der Linie hältst du am Betriebshof, schließt die Türen und rüstest den
  Wagen in drei Schritten ab (Fahrschalter 0, Türen verriegeln, Strom aus) – dafür gibt es +20.
- **Atmosphäre**: Die eigene Bahn trägt vorn auf dem Dach eine Zielanzeige mit Linie und Ziel; bei
  Regen laufen Fahrgäste mit Schirmen, auf der Straße stehen Pfützen mit Spritzern; bei Schnee
  liegen Kappen auf Dächern, Bäumen und parkenden Autos.
- **Karriere**: Punkte, Fahrten und Bestwerte je Linie werden in `localStorage` gespeichert, Level
  steigen alle 2500 Punkte, ab 3000 ist der Tatra frei. **STATISTIK** im Startbild zeigt Level,
  Punkte, die Bestwerte aller zwölf Linien und den Stand der Geschichte; **FORTSCHRITT LÖSCHEN**
  setzt Karriere und Geschichte zurück (zwei Klicks).
- **Minimap, Foto und Kamera**: oben links läuft die Linie als Miniaturkarte mit Positionspunkt;
  **FOTO** speichert einen 4-fach vergrößerten PNG-Schnappschuss, **KAM** schaltet zwischen Verfolg,
  Führerstand, Mitfahrer und **VOGEL** um (Vogel = dicht über dem Führerhaus, 14 m Bildhöhe).
- **Zwischenfälle** unterwegs: Kind auf dem Gleis (rechtzeitig bremsen, +70), Falschparker
  (anhalten und warten, +50), Türstörung, Ampelstörung, Fahrgastgeschichten. Dazu kurze Ansagen und
  Funksprüche im Meldungsband unter der Kopfzeile.
- **Kollegen anderer Linien** fahren voraus und entgegen; zu dicht auffahren kostet 60 Punkte.
- Halte, die man vorbeifährt, werden gemeldet; am letzten Halt kommt die Auswertung.

## Fahrende Straßenbahn

Auf der Netzkarte fährt die **Linie 1** (Prohlis – Betriebshof Waltherstraße, 12,5 km, 28 Halte) auf
dem echten Gleisverlauf: `assets/world/line1.json` (`chain`, `cum` in Metern, `stops` mit OSM-Namen).
Der Viewer (`js/world.js`) animiert sie mit 14 m/s; ab etwa 0,5 px/m wird sie maßstäblich als
dreiteiliger Zug gezeichnet, darunter als gelbe Marke mit Liniennummer. Der Knopf **Zug** schaltet
sie ein/aus und zentriert die Ansicht auf den Wagen, unten rechts steht der nächste Halt.

## Weltkarte

`assets/world/map.png` ist die große Karte: 2.800 × 2.500 m Dresden (Altstadt + Neustadt, beide
Elbufer, Hauptbahnhof bis Albertplatz) als **ein** Bild, 1 m = 3,2 px, also 8.960 × 8.000 px.
Gebaut aus 25 OSM-Patches à 600 m, die vor dem Rendern zu einem Datensatz verschmolzen werden –
deshalb keine Kachelkanten an den Patchgrenzen.

```bash
python3 tools/geo/worldmap.py            # Patches holen (Cache) + rendern
python3 tools/geo/worldmap.py --render   # nur neu rendern
```

## Altstadt-Demo (spielbar)

`demo.html` ist die spielbare Demo auf der echten Karte: Theaterplatz → Postplatz → Altmarkt →
Pirnaischer Platz, 1,32 km auf den OSM-Gleisen. Gedacht fürs Handy im Querformat: die Bahn liegt
gedreht in Fahrtrichtung von oben bis unten im Bild, links und rechts läuft die Karte mit.

```bash
python3 -m http.server 3002
# danach http://localhost:3002/demo.html öffnen
```

Karte und Fahrweg werden erzeugt mit `python3 tools/geo/demo_level.py` (schreibt
`assets/demo/map.png` und `assets/demo/level.json`, inklusive Gleispolylinien für die Nahansicht).

Steuerung: `W`/`↑` Gas, `S`/`↓` Bremse, `D` Türen, `Leertaste` Notbremse, `V` Ansicht wechseln,
`P` Pause, `R` neu starten, Mausrad/`+`/`−` Zoom.

## Steuerung

| Taste | Funktion |
| --- | --- |
| `W` / `↑` | Fahrschalter nach oben (Gas) |
| `S` / `↓` | Fahrschalter nach unten (Bremse) |
| Maus | Fahrschalter-Hebel ziehen – bleibt in der Stellung; Klick auf die Mittellinie = Neutral |
| `D` | Türen öffnen/schließen |
| `R` | Rollstuhlrampe an der ersten Tür aus-/einfahren |
| `Q` / `E` | Weiche links/rechts stellen |
| `K` | Klingel |
| `G` | Kolleginnen/Kollegen grüßen (+XP) |
| `T` | Türen für Nachläufer noch einmal öffnen |
| `Leertaste` | Notbremse |
| `P` | Pause |
| `M` | Ton an/aus |
| Mausrad / `+` `−` | Zoom (auch per Buttons im Panel „Ansicht“) |
| `0` | Standardansicht |
| — | Tempo 1× / 2× / 3× im Panel „Ansicht“ (Standard: 3×) |

## Funktionen

- **Schnelles Spieltempo**: standardmäßig 3× Zeitraffer, per Klick auf 1×/2× drosselbar; Türen, Fahrgastwechsel und Signale sind zusätzlich gestrafft.
- **Luftbild-Optik**: Dächer mit Schlagschatten, Wiesen und Bäume, Asphalt mit Gehwegen, parkende Autos, Elbe – in niedriger Auflösung (ca. 4 CSS-Pixel pro Bildpixel) gerendert und ohne Weichzeichnung hochskaliert, also bewusst grob gepixelt.
- **Fahrschalter-Hebel** mit Neutralstellung: oben Gas, unten Bremse, stufenlos; Türen und Rampe sind verriegelt.
- **12 echte DVB-Linien** (1, 2, 3, 4, 6–13) mit Endstellen und Haltestellenfolgen (Stand 2026), jede in Hin- und Rückrichtung wählbar – der komplette Streckenverlauf der gewählten Linie liegt beim Start schon berechnet vor und ist von Anfang an auf der Karte eingezeichnet.
- **Straßenbahn-Signale (Fs)** wie in Dresden: weißer Balken im schwarzen Gehäuse – Hp0 waagerecht, Hp1 senkrecht, Hp2 schräg (die Schräge zeigt den Weichenast); dazu Signalhalt, Hp0-Überfahren kostet Punkte.
- **Weichen** selbst stellen – falsche Stellung bleibt rot und führt in die Umleitung; die Karte zeigt den gebogenen Weichenverlauf.
- **Fahrgastwechsel** mit Ein-/Aussteigen, Nachläufer-Event und kleinen Sprechblasen.
- **Rollstuhl-Event**: An nicht barrierefreien Haltestellen muss die Rampe an der ersten Tür ausgeklappt werden – beim Ein- und Aussteigen, sonst gehen die Türen nicht zu.
- **Andere Bahnen**: entgegenkommende und kreuzende Kurse auf dem Gegengleis, grüßbar per Klingel (+XP).
- **Ereignisse**: Unfall mit Streckensperrung und Umleitung, Hindernis auf dem Gleis, Leitstellenfunk.
- **Bewertung** am Endterminus: Pünktlichkeit, bediente Halte, Signalvergehen, Vorfälle, Zufriedenheit.

## Aufbau

```
game.html         HUD, Menü, Auswertung
css/game.css      Pixel-HUD, Layout
js/game.js        Spielzustand, Fahrphysik, Türen, Events, HUD, Eingabe
assets/           Netz-, Strecken- und Bilddaten
```

Die Karte ist eine spielbare, schematische Zeichnung des Dresdner Netzes – keine maßstabsgetreue Vermessung. Linienverläufe orientieren sich an den DVB-Linienübersichten (Stand Januar 2026); Zwischenhalte sind auf die wichtigen beschränkt.

## Lizenz und Quellen

Der Code steht unter der MIT-Lizenz (`LICENSE`). Gleis-, Haltestellen- und Kartendaten:
© OpenStreetMap-Mitwirkende, ODbL 1.0 – Einzelheiten in `CREDITS.md`. Kein offizielles Angebot
der DVB AG. Nur zu Unterhaltungszwecken.
