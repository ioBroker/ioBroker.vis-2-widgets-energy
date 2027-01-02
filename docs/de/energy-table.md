# Energiesummen

![Energiesummen](../../img/energyTable.png)

Eine Zeile je Quelle mit Menge und Kosten und darunter die Summe der Kosten. Die Tabelle ist nicht auf Strom
beschränkt: Wasser oder Gas bekommen einfach eine eigene Einheit.

## Konfiguration

### Allgemein

| Feld                          | Bedeutung                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------- |
| Ohne Rahmen / Name            | Karte und Titel                                                                   |
| Woher die Energiemenge kommt  | *Wert des Datenpunkts* für fertige Summen, *Summe aus der History* für Zählerstände über den [gewählten Zeitraum](README.md#der-zeitraum) |
| Anzahl der Zeilen             | 1 bis 30                                                                          |
| Kopfzeile / Summe anzeigen    | Die erste und die letzte Zeile                                                    |
| Name der Summe                | Ohne Angabe „Zusammen“                                                            |
| Währung / Nachkommastellen der Kosten | Gelten für alle Zeilen                                                    |
| Schriftgröße                  | In Pixel                                                                          |

### Zeile 1 … n

| Feld                                | Bedeutung                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------- |
| OID                                 | Datenpunkt mit der Menge                                                    |
| Name / Farbe                        | Die Farbe steht als kleines Quadrat vor dem Namen                           |
| Einheit / Nachkommastellen / Multiplikator | Gelten für die Menge                                                 |
| Abziehen                            | Menge und Kosten bekommen ein Minus, z. B. bei der Einspeisung              |
| Kosten-OID                          | Datenpunkt mit den Kosten. Richtig bei dynamischen Preisen                  |
| Preis                               | Preis je Einheit, wenn es keinen Datenpunkt mit den Kosten gibt             |

Hat keine Zeile Kosten, fehlen die Spalte und die Summe.

## Kosten bei dynamischen Preisen

Ein fester Preis mal der Menge eines Monats stimmt nicht, wenn sich der Preis jede Stunde ändert. Dafür braucht es
einen Datenpunkt, der die Kosten laufend aufaddiert, also einen Zähler in Euro. Ihn kann ein Skript schreiben, manche
Adapter liefern ihn schon. Er wird aufgezeichnet und als *Kosten-OID* eingetragen.
