# Energy totals

![Energy totals](../../img/energyTable.png)

One row per source with the amount and the costs, and the sum of the costs below. The table is not limited to
electricity: water or gas simply get a unit of their own.

## Configuration

### Common

| Field                         | Meaning                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| Without frame / Name          | Card and title                                                                     |
| Where the energy comes from   | *Value of the data point* for finished sums, *Sum from the history* for meter readings over the [selected period](README.md#the-period) |
| Number of rows                | 1 to 30                                                                            |
| Show the header / the total   | The first and the last row                                                         |
| Name of the total             | Empty shows "Total"                                                                |
| Currency / Decimals of the costs | For all rows                                                                    |
| Font size                     | In pixels                                                                          |

### Row 1 … n

| Field                         | Meaning                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| OID                           | Data point with the amount                                                         |
| Name / Color                  | The color is a small square in front of the name                                   |
| Unit / Decimals / Multiplier  | For the amount                                                                     |
| Subtract                      | Amount and costs get a minus sign, e.g. for the feed-in                            |
| Costs OID                     | Data point with the costs. The right choice for dynamic prices                     |
| Price                         | Price per unit, if there is no data point with the costs                           |

If no row has costs, the column and the total are missing.

## Costs with dynamic prices

A fixed price times the amount of a month is wrong if the price changes every hour. This needs a data point that adds up
the costs all the time, so a meter in euros. A script can write it, and some adapters already have one. Log it and enter
it as *Costs OID*.
