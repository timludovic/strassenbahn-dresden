# itch.io – Straßenbahn Dresden (HTML5)

## Paket
`release/linie-1-itch.zip` (2,5 MB, 8,4 MB entpackt) – Wurzelverzeichnis enthält `index.html`,
`css/`, `js/`, `assets/`. Kein Server, keine externen Requests, läuft offline im Browser.

Enthält `assets/world/lines.json`, `assets/game/landmarks.json` und `assets/game/map_<linie>.json`
für alle zwölf Linien.
Das Zip ist Build-Ausgabe und steht nicht im Repo (siehe `.gitignore`).
Neu bauen: `python3 tools/itch_build.py` – hochladen: `bash tools/itch_publish.sh`
(Key aus `BUTLER_API_KEY`, `Itch_Api_Key` oder `Itch`, oder aus `~/.config/strassenbahn/itch.key`;
Ziel `timludovic/tramsim:html5`).
butler selbst: `https://broth.itch.zone/butler/linux-amd64/LATEST/archive/default`
(für macOS arm64 `.../butler/darwin-arm64/...`; die alte Domain `broth.itch.ovh` löst nicht mehr auf)
nach `~/bin/butler` (dort liegen auch `7z.so` und `libc7zip.dylib`).
Die Version steht im `<meta name="build">` von `game.html` und erscheint im Startbild.

## Hochladen
**Weg A (ohne API-Key):** itch.io → *Create new project* → **Kind of project: HTML** →
*Uploads* → Zip reinziehen → „This file will be played in the browser" ✓ →
Embed: **1280 × 720** oder *fullscreen*.

**Weg B (butler):** `bash tools/itch_publish.sh` (baut und pusht in den Kanal `html5`).

## Store-Seite

**Titel:** Straßenbahn Dresden – Der Simulator

**Kurzbeschreibung:** Zwölf Dresdner Straßenbahnlinien auf echtem Gleisnetz, jede in Hin- und
Rückrichtung: Fahrplan, Sifa, Weichen, Rangieren, Wetter, Fahrgäste, Anschlusssicherung,
Tagesaufträge und Einrückfahrt – Pixelart im Querformat mit Karriere und der Geschichte
„Sechs Schichten“.

**Beschreibung:**
> **Startbildschirm mit Linien- und Richtungswahl:** Linie aussuchen, **HINFAHRT** oder
> **RÜCKFAHRT** wählen (z. B. Linie 7 Weixdorf → Pennrich oder Pennrich → Weixdorf) und mit
> **FAHRT STARTEN** losfahren. Dazu Geschichte, Fahrschule, Statistik, Garage und alle
> Einstellungen übersichtlich auf einem Titelbild.
>
> **Geschichte „Sechs Schichten“:** sechs kurze, zusammenhängende Schichten mit Briefing,
> Funksprüchen und Zielvorgaben – vom ersten Tag in Prohlis über Regen, Hitze und Nachtfahrt
> bis zur letzten Fahrt an Heiligabend. Gewertet wird eine Schicht, wenn alle vorgesehenen
> Halte bedient sind und kein Unfall passiert; Fortschritt und Bestwerte werden gespeichert,
> jede geschaffte Schicht schaltet die nächste frei. Nach der letzten Schicht fährst du auf
> Wunsch noch als Einrückfahrt in den Betriebshof und rüstest den Wagen ab.
>
> Alle Linien 1–4 und 6–13, jede auf ihrem echten Gleisverlauf und in beiden Richtungen fahrbar:
> 12 bis 33 km, 26 bis 66 Halte. In Rückrichtung werden Halte, Bahnsteige, Zielansage,
> Zielanzeige, eingleisige Abschnitte und Wahrzeichen mitgespiegelt.
>
> **Garage und Designs:** acht Anstriche für die eigene Bahn – DVB Gelb, Linienfarbe, Elfenbein-Rot,
> Elbflorenz, Nachtlinie, Weihnachtsbahn, Silberpfeil und Elbtal Grün – mit Vorschau, sofort
> sichtbar auch bei Doppeltraktion und dauerhaft gespeichert.
>
> **Anschlusssicherung:** Die Leitstelle bittet an bis zu drei Halten je Linie, auf eine
> Anschlusslinie zu warten – mit offenen Türen stehen bleiben, bis die Wartezeit abläuft (+60),
> vorbeifahren kostet Punkte und Stimmung. **Tagesaufträge:** drei wechselnde Aufträge je Fahrt
> (klingeln, sanden, Anschluss halten, kein Rotlicht, pünktlich, Stimmung) bringen Extrapunkte.
> **Veranstaltungsverkehr:** Andrang per Startbild auf AUTO, AUS, STADION oder MARKT stellen –
> mehr Fahrgäste, Fahnen und Marktstände an den betroffenen Halten, +60 für jeden bedienten
> Andrang-Halt. **Einrückfahrt:** am Betriebshof Türen schließen und den Wagen in drei Schritten
> abrüsten (Fahrschalter 0, Türen verriegeln, Strom aus). **Atmosphäre:** Zielanzeige auf dem Dach,
> Schirme im Regen, Pfützen mit Spritzern und Schneekappen auf Dächern, Bäumen und Autos.
>
> **Lebendige Karte:** Dächer mit First und Gauben, Schlagschatten, cremefarbene Bürgersteige,
> Fahrbahnmarkierungen, Straßen-, Park- und Hofbäume, Wiesen mit Gras und Blumen, parkende Autos
> am Fahrbahnrand und Fußgänger auf den Gehwegen; die Minimap zeigt alle Halte.
>
> Die Kamera sitzt am Wagen und dreht mit der Fahrtrichtung – der Zug bleibt immer senkrecht in
> der Bildmitte und füllt die Höhe, in der Kurve dreht sich die Stadt um ihn.
>
> Rechts fahren: der eigene Wagen läuft auf dem rechten Gleis, Gegenbahnen kommen links entgegen.
> An eingleisigen Abschnitten und Engstellen heißt es warten, bis der Gegenwagen durch ist.
>
> An jeder Haltestelle warten Fahrgäste am Bahnsteig. Türen öffnen, aus- und einsteigen lassen,
> weiterfahren. Unterwegs warten Straßenbahn-Ampeln im Dresdner Form-Stil (weiße Formen statt
> Farben), falsch gestellte Weichen, Falschparker, Kinder auf dem Gleis und kurze Ansagen aus der
> Leitstelle.
>
> Fahrplan mit Pünktlichkeitsanzeige, Sifa alle 40 Sekunden (im Startbild abschaltbar), Fahrstufen,
> Klingel („ding-dong“) gegen kreuzende Fußgänger, Türen je Wagen, Sanden bei Nässe,
> Baustellen mit „Halt entfällt“, Querverkehr, Vorrangschaltung an den
> Ampeln und echte Rangierarbeit, wenn die Weiche falsch stand: ins Stumpfgleis, zurücksetzen,
> weiter.
>
> Der Fahrmotor hat eine Temperaturanzeige: Dauervollgas heizt ihn auf, ab 94 °C wird die Leistung
> gedrosselt, ab 102 °C schaltet der Thermoschutz ab – dann heißt es abkühlen. Fahrstufe 2 reicht.
>
> **Fahrschule** im Startbild: sechs Schritte – anfahren, klingeln, Sifa, Zielbremsen, Türen,
> Weiche – mit +200 Punkten am Ende.
>
> **Türen pro Wagen:** TÜREN öffnet nur die Wagen, die am Bahnsteig stehen. Mit W1–W4 (Tasten 7–0)
> lassen sich einzelne Wagen bedienen; ein Wagen neben dem Bahnsteig kostet 25 Punkte.
>
> **Verkehr:** Autos fahren auf den Straßen aus OpenStreetMap, Gegenbahnen kommen entgegen,
> Fußgänger und Radfahrer kreuzen. Jede Kreuzung hat eigene Rot-Grün-Ampeln für die Autos:
> Sie halten vor der Haltlinie, fahren nur bei Grün und nur ein, wenn hinter dem Gleis Platz
> ist. Naht die Bahn, wird sofort geräumt; die Bahn bekommt erst Grün, wenn kein Auto mehr
> auf dem Gleis ist. Straßen, die das Gleis nur streifen oder neben ihm verlaufen, bleiben
> für Autos gesperrt. Ein Klingelstoß schickt Querverkehr zurück (+20) und schickt auch Autos
> zügig über die Kreuzung; blinkt oben rechts „KLINGEL xx m“, heißt es klingeln. Fahrgäste warten
> sichtbar am Bahnsteig und laufen animiert zur Tür.
>
> **Wahrzeichen an echter Lage:** Vom Zwinger über Semperoper, Frauenkirche, Residenzschloss und
> Goldenen Reiter bis zu Blauem Wunder, Albertplatz, Hauptbahnhof, Gläserner Manufaktur, Großer
> Garten, Yenidze und Stadion – 20 Dresdner Wahrzeichen stehen in der Karte, wo sie wirklich sind.
> Kommt man vorbei, erscheint eine Karte mit Name, Richtung und Abstand, am Gleis steht ein Schild,
> die Minimap markiert sie, ein goldener Zeiger am Bildrand zeigt auf weit entfernte, und die
> Abrechnung zählt die entdeckten Wahrzeichen.
>
> **Licht und Leben:** Bei Nacht leuchten Straßenlaternen, Fenster, Bahnsteig- und Werbeleuchten,
> Signale, Auto-Ampeln, Weichenlaternen, Baustellenbaken, Scheinwerfer und angestrahlte Wahrzeichen.
> An den Haltestellen stehen Werbetafeln, Fahrscheinautomaten, Bänke und Fahrradständer, Fahrgäste
> warten und schlendern; mehr Weichen und mehr Gegenbahnen sorgen für Betrieb.
>
> Wetter und Tageszeit (Sonne, Regen, Schnee, Laub, Nebel, Nacht mit Scheinwerfer), Fahrgaststimmung,
> Rollstuhlrampe, Ansagen und Entscheidungen bei Vorfällen (ohnmächtiger Fahrgast, Fundsache,
> Schwarzfahrer, Kind ohne Begleitung, Andrang an der Tür). Doppeltraktion auf Wunsch.
>
> **Ansagen im Dresdner Stil:** Beim Anfahren spricht eine deutsche Frauenstimme „Nächste
> Haltestelle: …“ mit Umstiegshinweisen („Umsteigemöglichkeiten zu den Linien …“, am Hauptbahnhof
> „Übergang zum Fern- und Regionalverkehr“, bei S-Bahnhöfen „Übergang zur S-Bahn“), am Ende
> „Endhaltestelle. Bitte alle aussteigen.“ Die Texte kommen aus der Browser-Sprachsynthese;
> Originalaufnahmen der DVB sind nicht frei verfügbar und werden nicht verwendet.
>
> Fünf Fahrzeugtypen (NGT6DD 28 m, NGT D8DD 33 m, NGT DXDD 38 m, NGT D12DD 45 m und der
> freischaltbare Tatra T4D) mit eigener Physik. Karriere mit Punkten, Leveln und Bestwerten je Linie,
> Minimap, Foto-Modus und vier Kameras inklusive Vogelperspektive dicht über dem Dach. Strecke und
> Stadt aus OpenStreetMap-Daten, Pixelart im 192×108-Grundmaßstab (2–3× aufgelöst, ca. 4 CSS-Pixel pro Pixel).

**Controls (itch-Feld):** großer Fahrschalter links antippen/ziehen (hoch = Strom, runter = Bremse) ·
TÜREN-Knopf rechts · WEICHE ◀ ▶ und SIFA/SAND unten · W1–W4 für einzelne Wagen ·
KAM/FOTO/TON/KLL rechts · W/↑ und S/↓ auf der Tastatur · Z/X Weiche links/rechts · F Sifa ·
K Klingel · G Sanden · 7–0 Türen Wagen 1–4 · C Kamera · V Foto · M Ansagen · H Garage · B rangieren ·
Startbildschirm: Linie und HINFAHRT/RÜCKFAHRT wählen, FAHRT STARTEN, GESCHICHTE/FAHRSCHULE/
STATISTIK/GARAGE, Einstellungen · Esc Kapitel schließen ·
1–5 Wagentyp · Linienknopf oben links (auch Wetter, Nacht, Doppeltraktion, Kamera, Ansagen) ·
R neu · +/− Zoom · P Pause

**Tags:** `pixel-art`, `tram`, `driving`, `simulation`, `2d`, `germany`, `dresden`

## Bilder

`release/itch/cover.png` (630 × 500, Pflicht fürs Grid) und `release/itch/screenshot-1.png`
bis `-3.png` (1280 × 720) – bei itch als Cover bzw. unter *Screenshots* hochladen.

## Credits (Feld „Credits“)

Gleis-, Haltestellen- und Kartendaten: © OpenStreetMap-Mitwirkende, ODbL 1.0
(https://www.openstreetmap.org/copyright). Liniennetz nach den DVB-Linienübersichten –
kein offizielles Angebot der DVB AG. Code: MIT (`LICENSE`). Klingel, Fahrgeräusch und
Ansagen entstehen zur Laufzeit im Browser (Sprachsynthese mit Dresdner Ansagetexten); es
werden keine Audio-Dateien mitgeliefert, Originalaufnahmen der DVB werden nicht verwendet.

## Hinweis
Kein offizielles Angebot der DVB AG. Gleisverlauf und Haltestellen aus OpenStreetMap (ODbL).
