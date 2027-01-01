// The borders of the bars and what is made of the answer of a history adapter. Needs no build and no ioBroker.

// A zone that changes its clock, whatever the machine is set to. Must be set before the first use of `Date`
process.env.TZ = 'Europe/Berlin';

const assert = require('node:assert');
const path = require('node:path');
const tsx = require('tsx/cjs/api');

const sources = path.join(__dirname, '..', 'src-widgets', 'src');
const { readSeries } = tsx.require(path.join(sources, 'History.ts'), __filename);
const { formatAxisNumber, formatIntervalLabel, getFromToTime, getIntervalBorders } = tsx.require(
    path.join(sources, 'Utils.ts'),
    __filename,
);

const HOUR = 3_600_000;

/** The borders of the period that contains the given moment */
function bordersOf(interval, moment) {
    return getIntervalBorders(interval, getFromToTime(moment, interval).from);
}

/** A counter that grows by one every hour and is written ten seconds before the full hour */
function counter(from, to) {
    const values = [];
    for (let ts = from.getTime() + HOUR; ts <= to.getTime(); ts += HOUR) {
        values.push({ ts: ts - 10_000, val: values.length + 1 });
    }
    return values;
}

/**
 * A history adapter with the aggregation `max`
 *
 * @param values what it has stored
 * @param knowsBorders false for an adapter older than the option `intervalBorders`
 */
function fakeSocket(values, knowsBorders = true) {
    const socket = {
        requests: [],
        getHistory(id, options) {
            socket.requests.push(options);
            let borders = knowsBorders ? options.intervalBorders : undefined;
            if (!borders) {
                const step = (options.end - options.start) / options.count;
                borders = Array.from({ length: options.count + 1 }, (_, i) => options.start + step * i);
            }
            const result = [];
            for (let i = 0; i < borders.length - 1; i++) {
                const inside = values.filter(item => item.ts >= borders[i] && item.ts < borders[i + 1]);
                if (inside.length) {
                    result.push({
                        ts: Math.round((borders[i] + borders[i + 1]) / 2),
                        val: Math.max(...inside.map(item => item.val)),
                    });
                }
            }
            return Promise.resolve(result);
        },
    };
    return socket;
}

describe('Borders of the bars', () => {
    it('a year has twelve calendar months', () => {
        const borders = bordersOf('year', new Date(2026, 5, 15));
        assert.strictEqual(borders.length, 13);
        borders.forEach((ts, i) => assert.strictEqual(ts, new Date(2026, i, 1).getTime()));
    });

    it('a month has as many days as the calendar says', () => {
        assert.strictEqual(bordersOf('month', new Date(2026, 1, 10)).length - 1, 28);
        assert.strictEqual(bordersOf('month', new Date(2028, 1, 10)).length - 1, 29);
        assert.strictEqual(bordersOf('month', new Date(2026, 3, 30)).length - 1, 30);
    });

    it('every day starts at midnight, also after the clock was changed', () => {
        for (const moment of [new Date(2026, 2, 15), new Date(2026, 9, 15)]) {
            for (const ts of bordersOf('month', moment)) {
                assert.strictEqual(new Date(ts).getHours(), 0);
            }
        }
        // Sunday is the last day of its week
        const week = bordersOf('week', new Date(2026, 2, 29, 12));
        assert.strictEqual(week.length, 8);
        assert.strictEqual(week[0], new Date(2026, 2, 23).getTime());
        assert.strictEqual(week[7], new Date(2026, 2, 30).getTime());
    });

    it('a day has 24 hours, and 23 or 25 when the clock is changed', () => {
        assert.strictEqual(bordersOf('day', new Date(2026, 3, 24)).length - 1, 24);
        assert.strictEqual(bordersOf('day', new Date(2026, 2, 29, 12)).length - 1, 23);
        assert.strictEqual(bordersOf('day', new Date(2026, 9, 25, 12)).length - 1, 25);
    });
});

describe('Labels', () => {
    it('every month of a year has its own name, in the language of vis-2', () => {
        const label = lang =>
            bordersOf('year', new Date(2026, 5, 15))
                .slice(0, -1)
                .map(ts => formatIntervalLabel(ts, 'year', lang));
        assert.strictEqual(new Set(label('de')).size, 12);
        assert.strictEqual(label('de')[4], 'Mai');
        assert.strictEqual(label('en')[4], 'May');
    });

    it('weekdays, days and hours', () => {
        const ts = new Date(2026, 11, 7, 5).getTime();
        assert.strictEqual(formatIntervalLabel(ts, 'week', 'de'), 'Mo');
        assert.strictEqual(formatIntervalLabel(ts, 'week', 'en'), 'Mon');
        assert.strictEqual(formatIntervalLabel(ts, 'month', 'de'), '07.12');
        assert.strictEqual(formatIntervalLabel(ts, 'day', 'de'), '05:00');
    });

    it('the steps of an axis stay apart', () => {
        const steps = [0, 0.2, 0.4, 0.6000000000000001, 0.8, 1].map(formatAxisNumber);
        assert.strictEqual(new Set(steps).size, 6);
        assert.strictEqual(steps[5], '1');
        assert.ok(steps[3].length === 3, steps[3]);
    });
});

describe('Reading a counter', () => {
    const values = counter(new Date(2025, 11, 1), new Date(2027, 0, 1));

    async function read(interval, moment, socket) {
        const series = await readSeries({
            socket,
            id: 'x.0.counter',
            instance: 'history.0',
            borders: bordersOf(interval, moment),
            aggregate: 'max',
            difference: true,
        });
        return series.map(point => point.val);
    }

    it('the bars of a year hold exactly the hours of their month', async () => {
        const socket = fakeSocket(values);
        const borders = bordersOf('year', new Date(2026, 5, 15));
        const expected = borders.slice(1).map((ts, i) => (ts - borders[i]) / HOUR);

        assert.deepStrictEqual(await read('year', new Date(2026, 5, 15), socket), expected);
        assert.strictEqual(expected[1], 28 * 24);
        assert.strictEqual(socket.requests.length, 1);
        // the twelve months, and the one before them
        assert.strictEqual(socket.requests[0].count, 13);
        assert.strictEqual(socket.requests[0].intervalBorders.length, 14);
    });

    it('a month with a change of the clock', async () => {
        const march = await read('month', new Date(2026, 2, 5), fakeSocket(values));
        assert.strictEqual(march[28], 23);
        assert.deepStrictEqual([...new Set(march.filter((_, i) => i !== 28))], [24]);
    });

    it('asks for equally long bars with the count alone', async () => {
        for (const [interval, moment, count] of [
            ['day', new Date(2026, 3, 24), 25],
            ['week', new Date(2026, 3, 22), 8],
            ['month', new Date(2026, 6, 5), 32],
        ]) {
            const socket = fakeSocket(values);
            await read(interval, moment, socket);
            assert.strictEqual(socket.requests[0].intervalBorders, undefined);
            assert.strictEqual(socket.requests[0].count, count);
        }
    });

    it('a history adapter that does not know the borders still fills every month', async () => {
        const year = await read('year', new Date(2026, 5, 15), fakeSocket(values, false));
        assert.strictEqual(year.length, 12);
        assert.ok(
            year.every(val => val > 700 && val < 760),
            year.join(', '),
        );
    });

    it('does not send the borders for an integral without interpolation', async () => {
        const request = { id: 'x', instance: 'history.0', difference: false, aggregate: 'integral' };
        const borders = bordersOf('year', new Date(2026, 5, 15));

        let socket = fakeSocket(values);
        await readSeries({ ...request, socket, borders, integralInterpolation: 'none' });
        assert.strictEqual(socket.requests[0].intervalBorders, undefined);

        socket = fakeSocket(values);
        await readSeries({ ...request, socket, borders, integralInterpolation: 'linear' });
        assert.deepStrictEqual(socket.requests[0].intervalBorders, borders);
    });
});
