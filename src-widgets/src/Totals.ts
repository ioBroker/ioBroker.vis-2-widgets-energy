/**
 * Reading the energy of a period from counters.
 *
 * The widgets of an energy page ask for the same counters: the flow, the table and the rings all need what came from
 * the grid. The totals are therefore shared for a moment, and only a few requests are under way at the same time, as a
 * history adapter works on them one after the other and a request that has to wait would run into its deadline.
 */
import type { Connection } from '@iobroker/gui-components';

import { readTotal, type AggregateType } from './History';
import { getFromToTime, getIntervalBorders, type TimeIntervalType } from './Utils';

export interface TotalRequest {
    socket: Connection;
    /** Object ID of the counter */
    id: string;
    /** History instance, e.g. `history.0` */
    instance: string;
    /** Any moment of the period, 0 for the running one */
    start: number;
    interval: TimeIntervalType;
    aggregate: AggregateType;
    /** The data point is a counter: show what was added in the period */
    difference: boolean;
}

/** As long as a total is given to other widgets without reading it again */
const SHARED_MS = 30_000;

/** Requests to the history adapter at the same time */
const PARALLEL = 3;

const shared = new Map<string, { ts: number; total: Promise<number | null> }>();

const waiting: (() => void)[] = [];
let running = 0;

/**
 * Wait until one of the few places for requests is free, and read then
 *
 * @param read - the request
 */
export async function inTurn<T>(read: () => Promise<T>): Promise<T> {
    if (running >= PARALLEL) {
        // Whoever is done hands its place over, so the counter stays as it is
        await new Promise<void>(resolve => waiting.push(resolve));
    } else {
        running++;
    }
    try {
        return await read();
    } finally {
        const next = waiting.shift();
        if (next) {
            next();
        } else {
            running--;
        }
    }
}

/**
 * Get the borders to read a total with.
 *
 * A day is read in one piece: the value in front of it is then the last one of the day before, and not only of the
 * hour before, in which a counter that is logged on a change may well have no value at all. Longer periods are split,
 * so that a counter that was reset in between only loses a single day or month.
 *
 * @param interval - the period
 * @param start - any moment of the period, 0 for the running one
 * @returns The borders, see `getIntervalBorders()`
 */
export function getTotalBorders(interval: TimeIntervalType, start: number): number[] {
    const { from } = getFromToTime(start, interval);
    const borders = getIntervalBorders(interval, from);
    return interval === 'day' ? [borders[0], borders[borders.length - 1]] : borders;
}

/**
 * Read the energy of a period, or take what another widget has just read
 *
 * @param request - what to read
 * @returns The energy, or null if nothing could be read
 */
export function readPeriodTotal(request: TotalRequest): Promise<number | null> {
    const { socket, id, instance, start, interval, aggregate, difference } = request;
    const borders = getTotalBorders(interval, start);
    const key = JSON.stringify([id, instance, interval, borders[0], aggregate, difference]);
    const now = Date.now();

    for (const [other, entry] of shared) {
        if (now - entry.ts > SHARED_MS) {
            shared.delete(other);
        }
    }

    let entry = shared.get(key);
    if (!entry) {
        entry = { ts: now, total: inTurn(() => readTotal({ socket, id, instance, borders, aggregate, difference })) };
        shared.set(key, entry);
    }
    return entry.total;
}
