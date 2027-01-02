# Kachel

![Kacheln](../../img/valueTile.png)

Ein Wert mit Symbol und Name, darunter eine zweite Zeile und auf Wunsch ein Balken. Gedacht für die kleinen Zahlen
neben den großen Diagrammen: Ladezustand, Strompreis, Warmwasser, Kosten.

## Konfiguration

| Gruppe       | Feld                    | Bedeutung                                                                   |
| ------------ | ----------------------- | ---------------------------------------------------------------------------- |
| Allgemein    | Woher die Energiemenge kommt | *Wert des Datenpunkts* oder *Summe aus der History* für Zählerstände über den [gewählten Zeitraum](README.md#der-zeitraum) |
|              | Name / Symbol           | Kopf der Kachel                                                              |
|              | Schriftgröße / Textfarbe | Für den Wert                                                                |
| Wert         | OID                     | Datenpunkt mit dem Wert. Texte gehen auch                                    |
|              | OID abziehen            | Wird vom Wert abgezogen, z. B. die Vergütung von den Kosten                  |
|              | Ohne Vorzeichen         | 500 W statt −500 W                                                           |
| Zweite Zeile | Text                    | Ein eigener Text, auch mit Bindings, oder was vor dem zweiten Wert steht     |
|              | OID, Text hinter dem Wert | Ein zweiter Wert, z. B. „statt **6,66 €** ohne Solar“                      |
|              | Neben dem Wert          | Für breite Kacheln                                                           |
| Balken       | Balken-OID              | Ohne Angabe gilt der Wert der Kachel                                         |
|              | Balken von / bis        | Bei diesen Werten ist der Balken leer und voll                               |
|              | Balken bis (OID)        | Der volle Balken kommt aus einem Datenpunkt                                  |

## Rezept: Was hat der Strom gekostet?

1. *Woher die Energiemenge kommt* = Summe aus der History.
2. OID = Zähler der Bezugskosten in Euro, *OID abziehen* = Zähler der Vergütung, Einheit `€`, zwei Nachkommastellen.
3. Zweite Zeile: Text `statt`, OID = Zähler der Kosten ohne Solaranlage, Text hinter dem Wert `ohne Solar`.
4. Balken anzeigen, *Balken bis (OID)* = derselbe Zähler wie in der zweiten Zeile.
