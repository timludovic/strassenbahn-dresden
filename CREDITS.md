# Quellen und Credits

## Karten- und Gleisdaten

Gleisverläufe, Haltestellen, Gebäude, Straßen, Grünflächen und Gewässer stammen aus
**OpenStreetMap** und stehen unter der **Open Database License (ODbL) 1.0**.

- © OpenStreetMap-Mitwirkende
- Lizenz: https://opendatacommons.org/licenses/odbl/1-0/
- Nutzungshinweise: https://www.openstreetmap.org/copyright

Die Daten wurden mit den Skripten in `tools/geo/` über Overpass abgerufen und zu
Korridor-Karten (`assets/game/map_<linie>.json`), Strecken (`assets/world/lines.json`)
und Netzkarten-Kacheln gerendert. Wer das Spiel oder die Daten weiterverbreitet, muss
diesen Hinweis und die ODbL mitgeben; abgeleitete Datenbanken bleiben unter der ODbL.

## Liniennetz

Liniennummern, Endstellen und Haltestellenfolgen orientieren sich an den
DVB-Linienübersichten (Stand 2026). Das Spiel ist **kein offizielles Angebot der
DVB AG** und steht in keiner Verbindung zu ihr. Namen, Figuren und Dialoge der
Geschichte „Sechs Schichten“ sind erfunden.

## Ton

Klingel und Fahrgeräusch werden zur Laufzeit im Browser mit der Web Audio API
erzeugt, Ansagen über die `speechSynthesis`-Stimme des Systems. Es werden keine
Audio-Dateien mitgeliefert.

## Grafik

Die Pixelgrafik wird vollständig im Spiel gezeichnet: Grundmaßstab 192×108, je nach
Bildschirmgröße 2× bis 3× aufgelöst (384×216 bis 576×324) und ohne Weichzeichnung hochskaliert;
die Karten entstehen aus den OSM-Daten in `tools/geo/`. Es werden keine externen
Bilder oder Schriften nachgeladen.

## Code

MIT-Lizenz, siehe `LICENSE`.
