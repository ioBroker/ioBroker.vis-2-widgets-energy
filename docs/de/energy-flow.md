# Energiefluss

![Energiefluss](../../img/energyFlow.png)

Solar, Netz und Batterie rund um das Haus und dahinter die Verbraucher. Die Linien sind so dick wie die Energie, die
darüber läuft, und der Ring um das Haus zeigt, woher der Strom kam.

Der Unterschied zur [Verteilung](distribution.md): Dort ist jeder Kreis mit dem Haus verbunden. Hier sieht man auch,
was direkt vom Dach ins Netz oder in die Batterie ging, und das Widget kann einen ganzen Zeitraum zeigen.

## Zwei Betriebsarten

| *Woher die Energiemenge kommt* | Was Sie eintragen                         | Was Sie sehen                                     |
| ------------------------------ | ------------------------------------------ | -------------------------------------------------- |
| Wert des Datenpunkts           | Leistung in `W` oder `kW`                  | Was gerade fließt, mit wandernden Punkten          |
| Wert des Datenpunkts           | Tagessummen in `kWh`                       | Was heute geflossen ist                            |
| Summe aus der History          | **Zählerstände** in `kWh`, die aufgezeichnet werden | Tag, Woche, Monat oder Jahr, siehe [Der Zeitraum](README.md#der-zeitraum) |

## Woher das Widget die Wege kennt

Zähler messen nur, was in ein Gerät hinein- oder herausgeht. Der Weg dazwischen wird berechnet:

1. Kommt mehr aus dem Netz, als das Haus braucht, geht der Rest in die Batterie.
2. Das Dach lädt die Batterie und speist ein. Was übrig bleibt, hat das Haus direkt verbraucht.
3. Reicht das Dach für die Einspeisung nicht, kommt der Rest aus der Batterie.

Für die Leistung eines Augenblicks ist das genau. Für einen Zeitraum ist es eine Schätzung, weil die Summen nicht
sagen, was gleichzeitig passiert ist.

## Konfiguration

### Allgemein

| Feld                          | Bedeutung                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------- |
| Ohne Rahmen / Name            | Karte und Titel                                                                  |
| Woher die Energiemenge kommt  | Siehe oben                                                                       |
| Einheit                       | Aus `W` und `Wh` werden ab 1000 `kW` und `kWh`                                   |
| Nachkommastellen              | Gilt nicht für `W`. Ab 1000 entfallen sie                                        |
| Werte ignorieren unter        | Kleinere Werte zählen als 0. Ohne Angabe 15 W                                    |
| Keine Animation               | Blendet die wandernden Punkte aus                                                |

### Solar, Netz, Batterie, Haus

| Feld                             | Bedeutung                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------- |
| Erzeugung-OID                    | Was das Dach liefert. Ohne Angabe fehlt der Kreis                            |
| Ein Datenpunkt für das Netz      | Ein Wert für beide Richtungen: positiv ist Bezug, negativ ist Einspeisung     |
| Netzbezug-OID / Einspeisung-OID  | Getrennte Datenpunkte. Für die History immer nötig                            |
| Ein Datenpunkt für die Batterie  | Ein Wert für beide Richtungen: positiv ist Entladen, negativ ist Laden        |
| Positiv ist Laden                | Einschalten, wenn der Wechselrichter andersherum zählt                        |
| Geladen-OID / Entladen-OID       | Getrennte Datenpunkte. Für die History immer nötig                            |
| Ladezustand-OID                  | Steht im Kreis der Batterie. Für vergangene Zeiträume wird er ausgeblendet    |
| Hausverbrauch-OID                | Optional, sonst aus den anderen berechnet                                     |
| Name / Farbe / Symbol            | Ohne Angabe gelten eigene Namen, Farben und Symbole                           |

### Verbraucher

| Feld                    | Bedeutung                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------- |
| Anzahl der Verbraucher  | 0 bis 12. Bis zu fünf passen gut nebeneinander                                      |
| Rest anzeigen           | Ergänzt, was das Haus verbraucht und kein Verbraucher gemessen hat                  |

Auf einem schmalen Bildschirm stehen die Verbraucher unter der Zeichnung statt daneben. Das Widget nimmt von selbst
die Anordnung, in der die Schrift größer wird.
