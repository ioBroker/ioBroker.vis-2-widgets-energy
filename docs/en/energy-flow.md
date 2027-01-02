# Energy flow

![Energy flow](../../img/energyFlow.png)

Solar, grid and battery around the house, with the consumers behind it. The lines are as thick as the energy that runs
over them, and the ring around the house shows where the electricity came from.

The difference to [Distribution](distribution.md): there every circle is connected to the house. Here you also see what
went from the roof straight into the grid or into the battery, and the widget can show a whole period.

## Two modes

| *Where the energy comes from* | What you enter                           | What you see                                           |
| ----------------------------- | ----------------------------------------- | ------------------------------------------------------- |
| Value of the data point       | Power in `W` or `kW`                      | What flows at the moment, with moving dots              |
| Value of the data point       | Sums of today in `kWh`                    | What has flowed today                                   |
| Sum from the history          | **Meter readings** in `kWh` that are logged | Day, week, month or year, see [The period](README.md#the-period) |

## How the widget knows the ways

Meters only measure what goes into or comes out of a device. The way in between is calculated:

1. If more comes from the grid than the house needs, the rest goes into the battery.
2. The roof charges the battery and feeds in. What is left was used by the house directly.
3. If the roof is not enough for the feed-in, the rest comes from the battery.

For the power of a moment this is exact. For a period it is an estimate, as the sums do not say what happened at the
same time.

## Configuration

### Common

| Field                         | Meaning                                                                          |
| ----------------------------- | --------------------------------------------------------------------------------- |
| Without frame / Name          | Card and title                                                                    |
| Where the energy comes from   | See above                                                                         |
| Unit                          | `W` and `Wh` become `kW` and `kWh` from 1000 on                                   |
| Decimals                      | Not used for `W`. They are dropped from 1000 on                                   |
| Ignore values below           | Smaller values count as 0. Empty means 15 W                                       |
| No animation                  | Hides the moving dots                                                             |

### Solar, grid, battery, house

| Field                             | Meaning                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------- |
| Production OID                    | What the roof delivers. Without it the circle is missing                      |
| One data point for the grid       | One value for both directions: positive is import, negative is feed-in        |
| Grid import OID / Grid export OID | Separate data points. Always needed for the history                           |
| One data point for the battery    | One value for both directions: positive is discharging, negative is charging  |
| Positive is charging              | Switch on if the inverter counts the other way round                          |
| Charged OID / Discharged OID      | Separate data points. Always needed for the history                           |
| State of charge OID               | Shown in the circle of the battery. Hidden for periods in the past            |
| House consumption OID             | Optional, otherwise calculated from the others                                |
| Name / Color / Symbol             | Empty uses the names, colors and symbols of the widget                        |

### Consumers

| Field                | Meaning                                                                               |
| -------------------- | -------------------------------------------------------------------------------------- |
| Number of consumers  | 0 to 12. Up to five fit well                                                           |
| Show the rest        | Adds what the house used and no consumer measured                                      |

On a narrow screen the consumers stand below the drawing instead of beside it. The widget takes the arrangement in
which the text gets larger.
