# Power over the day

![Power over the day](../../img/powerChart.png)

The power of several devices as lines in one chart. Unlike [Consumption](consumption.md) it does not show an amount of
energy per hour but the course in small steps, every five minutes for a day.

## Requirements

A **history instance** that logs the data points. The default history instance of the system settings is used.

## Configuration

| Field               | Meaning                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Shown time          | *Today* from 0 to 24 h, *Last hours*, or *Selected period* as in the [Interval selector](interval-selector.md) |
| Unit                | With `W` the axis is labelled in `kW` from 1000 on                                           |
| Show legend         | Names and current values under the chart. A click hides a line                                |
| Number of lines     | 1 to 12                                                                                       |
| OID / Name / Color  | Per line                                                                                      |
| Multiplier          | `-1` turns a line upside down, e.g. so that charging points downwards                         |
| Fill the area       | Fills the area down to zero                                                                   |

The values are read again every five minutes. The last point is the value of this moment.
