/** What the meters of a house say, all in the same unit and none of them negative */
export interface EnergyInput {
    solar: number;
    gridImport: number;
    /** `null` if nothing measures it, then it is what the house did not need */
    gridExport: number | null;
    /** What went into the battery */
    charge: number;
    /** What came out of the battery */
    discharge: number;
    /** `null` if nothing measures it, then it is what the others leave over */
    home: number | null;
}

/** Which way the energy took. The names say from where to where */
export interface EnergyFlows {
    solarToHome: number;
    solarToBattery: number;
    solarToGrid: number;
    batteryToHome: number;
    batteryToGrid: number;
    gridToHome: number;
    gridToBattery: number;
    /** The consumption of the house */
    home: number;
    gridImport: number;
    gridExport: number;
}

const positive = (value: number | null): number => Math.max(value || 0, 0);

/**
 * Find out which way the energy took between the roof, the battery, the grid and the house.
 *
 * Meters only count what comes out of or goes into a single device. What the grid delivered went into the house
 * as far as the house needed it, and only the rest can have gone into the battery. The roof serves the battery and
 * the grid before the house, because what was stored or fed in cannot have been used at home at the same time.
 *
 * It works for the power of a moment as well as for the energy of a period. For a period it is an estimate, as the
 * sums do not say what happened at the same time, but the errors only move between the sources of the same target.
 *
 * @param input - what the meters say
 * @returns The energy of every way
 */
export function splitFlows(input: EnergyInput): EnergyFlows {
    const gridImport = positive(input.gridImport);
    const solar = positive(input.solar);
    const discharge = positive(input.discharge);
    const charge = positive(input.charge);

    let gridExport: number;
    if (input.gridExport === null) {
        gridExport = input.home === null ? 0 : positive(solar + gridImport + discharge - charge - positive(input.home));
    } else {
        gridExport = positive(input.gridExport);
    }
    const home = input.home === null ? positive(solar + gridImport + discharge - charge - gridExport) : positive(input.home);

    let restSolar = solar;
    let restImport = gridImport;
    let restDischarge = discharge;
    let restCharge = charge;
    let restExport = gridExport;
    const take = (from: number, to: number): number => Math.max(Math.min(from, to), 0);

    // More from the grid than the house needed can only have gone into the battery
    let gridToBattery = take(restImport - home, restCharge);
    restImport -= gridToBattery;
    restCharge -= gridToBattery;

    const solarToBattery = take(restSolar, restCharge);
    restSolar -= solarToBattery;
    restCharge -= solarToBattery;

    const solarToGrid = take(restSolar, restExport);
    restSolar -= solarToGrid;
    restExport -= solarToGrid;

    const batteryToGrid = take(restDischarge, restExport);
    restDischarge -= batteryToGrid;

    const rest = take(restImport, restCharge);
    gridToBattery += rest;
    restImport -= rest;

    return {
        solarToHome: restSolar,
        solarToBattery,
        solarToGrid,
        batteryToHome: restDischarge,
        batteryToGrid,
        gridToHome: restImport,
        gridToBattery,
        home,
        gridImport,
        gridExport,
    };
}
