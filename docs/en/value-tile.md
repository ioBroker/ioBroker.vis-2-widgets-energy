# Value tile

![Tiles](../../img/valueTile.png)

One value with symbol and name, a second line under it and, if you like, a bar. Made for the small numbers beside the
large charts: state of charge, electricity price, hot water, costs.

## Configuration

| Group       | Field                   | Meaning                                                                       |
| ----------- | ----------------------- | ------------------------------------------------------------------------------ |
| Common      | Where the energy comes from | *Value of the data point*, or *Sum from the history* for meter readings over the [selected period](README.md#the-period) |
|             | Name / Symbol           | Head of the tile                                                               |
|             | Font size / Text color  | For the value                                                                  |
| Value       | OID                     | Data point with the value. Texts work as well                                  |
|             | Subtract OID            | Is subtracted from the value, e.g. the payment for the feed-in from the costs  |
|             | Without sign            | 500 W instead of −500 W                                                        |
| Second line | Text                    | A text of its own, also with bindings, or what stands in front of the second value |
|             | OID, Text behind the value | A second value, e.g. "instead of **6.66 €** without solar"                  |
|             | Beside the value        | For wide tiles                                                                 |
| Bar         | Bar OID                 | Empty takes the value of the tile                                              |
|             | Bar from / to           | At these values the bar is empty and full                                      |
|             | Bar to (OID)            | The full bar comes from a data point                                           |

## Recipe: what did the electricity cost?

1. *Where the energy comes from* = sum from the history.
2. OID = meter of the import costs in euros, *Subtract OID* = meter of the feed-in payment, unit `€`, two decimals.
3. Second line: text `instead of`, OID = meter of the costs without solar, text behind the value `without solar`.
4. Show a bar, *Bar to (OID)* = the same meter as in the second line.
