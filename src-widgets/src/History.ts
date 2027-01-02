/**
 * Reading history data for the chart widgets.
 *
 * Extracted from `Consumption` so that every widget that shows a period (`Consumption`, `EnergyCosts`) reads its
 * data the same way instead of carrying its own copy of the bucketing and of the counter handling.
 */
import type { Connection } from '@iobroker/gui-components';

/** One bar of a chart: the start of its bucket and the value of that bucket */
export interface HistoryPoint {
    ts: number;
    val: number;
}

export type AggregateType =
    | 'minmax'
    | 'max'
    | 'min'
    | 'average'
    | 'total'
    | 'count'
    | 'percentile'
    | 'quantile'
    | 'integral'
    | 'none';

export interface SeriesRequest {
    socket: Connection;
    /** Object ID to read */
    id: string;
    /** History instance, e.g. `history.0`, `sql.0`, `influxdb.0` */
    instance: string;
    /** Start of every bucket, and as the last entry the end of the last one. See `getIntervalBorders()` */
    borders: number[];
    aggregate: AggregateType;
    /** The OID is a monotonically increasing counter: show the difference between two buckets */
    difference: boolean;
    percentile?: number;
    quantile?: number;
    integralUnit?: number;
    integralInterpolation?: 'none' | 'linear';
    /** Give up after this many milliseconds. A missing history instance never answers at all. */
    timeout?: number;
}

/** `intervalBorders` is understood by the history adapters that use `@iobroker/aggregate` 1.1 or newer */
type HistoryOptionsWithBorders = ioBroker.GetHistoryOptions & { intervalBorders?: number[] };

/** A history instance that is not installed never answers and never rejects, so every read needs a deadline */
const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * `socket.getHistory()` with a deadline
 *
 * @param socket - the vis-2 socket from `props.context`
 * @param id - object ID to read
 * @param options - options for `getHistory`
 * @param timeout - deadline in milliseconds
 * @returns The history, or an empty list if nothing answered in time
 */
export function getHistory(
    socket: Connection,
    id: string,
    options: ioBroker.GetHistoryOptions,
    timeout = DEFAULT_TIMEOUT_MS,
): Promise<ioBroker.GetHistoryResult> {
    return new Promise(resolve => {
        let timer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
            timer = null;
            console.warn(`No answer from "${options.instance}" for "${id}" within ${timeout} ms`);
            resolve([]);
        }, timeout);

        socket
            .getHistory(id, options)
            .then(result => {
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                    resolve(result);
                } else {
                    console.warn(`Too late answer for ${id}`);
                }
            })
            .catch(e => {
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                    console.warn(`Cannot read history of "${id}": ${e as string}`);
                    resolve([]);
                }
            });
    });
}

/**
 * Whether the history adapter has to be told the borders, because the buckets are not equally long.
 *
 * That is the case for the months of a year and for every period with a switch of the daylight saving time. All the
 * others are described completely by the number of buckets.
 *
 * @param borders - start of every bucket and the end of the last one
 * @param request - what to read
 * @returns true if `count` alone would put the borders at the wrong place
 */
function needsBorders(borders: number[], request: SeriesRequest): boolean {
    // With borders the adapters always interpolate an integral, whatever `integralInterpolation` says
    if (request.aggregate === 'integral' && request.integralInterpolation !== 'linear') {
        return false;
    }
    const length = borders[1] - borders[0];
    return borders.some((border, i) => i > 0 && border - borders[i - 1] !== length);
}

/**
 * Read one object ID as a series of buckets over a period
 *
 * @param request - what to read and how to split it
 * @returns One point per bucket, always exactly one less than there are borders, and whether there was any data at all
 */
async function readBuckets(request: SeriesRequest): Promise<{ series: HistoryPoint[]; found: boolean }> {
    const edges = request.borders;
    const steps = edges.length - 1;
    const periodStart = edges[0];
    // The last millisecond of the period
    const periodEnd = edges[steps] - 1;

    // For a counter the value of the first bucket is only known once the value BEFORE the period is known,
    // so one extra bucket is read in front of it.
    const borders = request.difference ? [periodStart - (edges[1] - periodStart), ...edges] : edges;

    const options: HistoryOptionsWithBorders = {
        instance: request.instance,
        start: borders[0],
        end: periodEnd,
        // An adapter that does not know `intervalBorders` splits the period into `count` equally long parts
        count: borders.length - 1,
        from: false,
        ack: false,
        q: false,
        aggregate: request.aggregate || 'total',
        percentile: request.percentile,
        quantile: request.quantile,
        integralUnit: request.integralUnit,
        integralInterpolation: request.integralInterpolation,
    };
    if (needsBorders(borders, request)) {
        options.intervalBorders = borders;
    }

    const values = (await getHistory(request.socket, request.id, options, request.timeout)) as Array<
        ioBroker.State & { ts: number }
    >;

    const history = values
        .filter(item => item && item.val !== undefined && item.val !== null && typeof item.ts === 'number')
        .sort((a, b) => a.ts - b.ts);

    if (request.difference) {
        // Consumption of a bucket is the counter at its end minus the counter at the end of the one before it.
        // With an aggregation of `max` that is exactly the aggregated sample of each bucket.
        let previous = history.findLast(item => item.ts < edges[0]) ?? null;
        const result: HistoryPoint[] = [];

        for (let i = 0; i < steps; i++) {
            // The last bucket ends ON `periodEnd`, so its right edge has to be inclusive - otherwise the
            // current hour / day / month was silently dropped and the chart showed one bar too few.
            const isLast = i === steps - 1;
            const sample = history.find(
                item => item.ts >= edges[i] && (isLast ? item.ts <= edges[i + 1] : item.ts < edges[i + 1]),
            );

            if (sample && previous) {
                const diff = (sample.val as number) - (previous.val as number);
                // A counter that was reset would produce a huge negative bar; show a gap instead
                result.push({ ts: edges[i], val: diff >= 0 ? diff : 0 });
            } else {
                result.push({ ts: edges[i], val: 0 });
            }
            if (sample) {
                previous = sample;
            }
        }

        return { series: result, found: !!history.length };
    }

    const result: HistoryPoint[] = [];
    for (let i = 0; i < steps; i++) {
        const isLast = i === steps - 1;
        const sample = history.findLast(
            item => item.ts >= edges[i] && (isLast ? item.ts <= edges[i + 1] : item.ts < edges[i + 1]),
        );
        result.push({ ts: edges[i], val: sample ? ((sample.val as number) ?? 0) : 0 });
    }

    return { series: result, found: !!history.length };
}

/**
 * Read one object ID as a series of buckets over a period
 *
 * @param request - what to read and how to split it
 * @returns One point per bucket, always exactly one less than there are borders
 */
export async function readSeries(request: SeriesRequest): Promise<HistoryPoint[]> {
    return (await readBuckets(request)).series;
}

/**
 * Read the total of one object ID over a period
 *
 * @param request - what to read and how to split it
 * @returns The sum of all buckets, or null when nothing could be read
 */
export async function readTotal(request: SeriesRequest): Promise<number | null> {
    const { series, found } = await readBuckets(request);
    if (!found) {
        return null;
    }
    return series.reduce((sum, point) => sum + (Number.isFinite(point.val) ? point.val : 0), 0);
}
