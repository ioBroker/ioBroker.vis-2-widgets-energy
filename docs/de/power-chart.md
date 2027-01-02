# Leistungsverlauf

![Leistungsverlauf](../../img/powerChart.png)

Die Leistung mehrerer Geräte als Linien in einem Diagramm. Im Unterschied zum [Verbrauch](consumption.md) zeigt es nicht
eine Energiemenge je Stunde, sondern den Verlauf in kleinen Schritten, für einen Tag alle fünf Minuten.

## Voraussetzungen

Eine **History-Instanz**, die die Datenpunkte aufzeichnet. Verwendet wird die Standard-History-Instanz aus den
Systemeinstellungen.

## Konfiguration

| Feld                | Bedeutung                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------- |
| Gezeigte Zeit       | *Heute* von 0 bis 24 Uhr, *Letzte Stunden* oder *Gewählter Zeitraum* wie im [Intervallwähler](interval-selector.md) |
| Einheit             | Mit `W` wird die Achse ab 1000 in `kW` beschriftet                                          |
| Legende anzeigen    | Namen und Werte von jetzt unter dem Diagramm. Ein Klick blendet eine Linie aus               |
| Anzahl der Linien   | 1 bis 12                                                                                     |
| OID / Name / Farbe  | Je Linie                                                                                     |
| Multiplikator       | `-1` dreht eine Linie um, z. B. damit Laden nach unten zeigt                                 |
| Fläche füllen       | Füllt die Fläche bis zur Null                                                                |

Die Werte werden alle fünf Minuten neu gelesen. Der letzte Punkt ist der Wert von jetzt.
