// What the energy widgets calculate before they draw anything. Needs no build and no ioBroker.

process.env.TZ = 'Europe/Berlin';

const assert = require('node:assert');
const path = require('node:path');
const tsx = require('tsx/cjs/api');

const load = name => tsx.require(path.join(__dirname, '..', 'src-widgets', 'src', name), __filename);
const { splitFlows } = load('Flows.ts');
const { cutWay, getFlowLayout } = load('flowLayout.ts');
const { getSankeyLayout } = load('sankeyLayout.ts');
const { getTotalBorders, readPeriodTotal } = load('Totals.ts');
const { formatValue } = load('Format.ts');

const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual}`);

describe('Ways of the energy', () => {
    const none = { solar: 0, gridImport: 0, gridExport: 0, charge: 0, discharge: 0, home: null };

    it('a sunny day: the roof serves the house, the battery and the grid', () => {
        const flows = splitFlows({ solar: 36.3, gridImport: 3.5, gridExport: 6.5, charge: 8.4, discharge: 3.6, home: 28.5 });
        close(flows.solarToHome, 21.4, 'solar to home');
        close(flows.solarToBattery, 8.4, 'solar to battery');
        close(flows.solarToGrid, 6.5, 'solar to grid');
        close(flows.batteryToHome, 3.6, 'battery to home');
        close(flows.gridToHome, 3.5, 'grid to home');
        close(flows.gridToBattery + flows.batteryToGrid, 0, 'grid and battery');
    });

    it('a cheap night: the grid charges the battery', () => {
        const flows = splitFlows({ ...none, gridImport: 3200, charge: 1800 });
        assert.strictEqual(flows.home, 1400);
        assert.strictEqual(flows.gridToBattery, 1800);
        assert.strictEqual(flows.gridToHome, 1400);
    });

    it('the battery feeds into the grid', () => {
        const flows = splitFlows({ ...none, discharge: 1500, gridExport: 900 });
        assert.strictEqual(flows.batteryToGrid, 900);
        assert.strictEqual(flows.batteryToHome, 600);
        assert.strictEqual(flows.home, 600);
    });

    it('nothing is lost and nothing is invented', () => {
        let seed = 1;
        const random = max => {
            seed = (seed * 48271) % 2147483647;
            return (seed / 2147483647) * max;
        };
        for (let i = 0; i < 2000; i++) {
            const solar = random(9);
            const gridImport = random(4);
            const discharge = random(3);
            const all = solar + gridImport + discharge;
            const charge = Math.min(random(3), all);
            const gridExport = Math.min(random(6), all - charge);
            const flows = splitFlows({ solar, gridImport, discharge, charge, gridExport, home: null });

            Object.entries(flows).forEach(([name, value]) => assert.ok(value >= 0, `${name} ${value}`));
            close(flows.solarToHome + flows.solarToBattery + flows.solarToGrid, solar, 'solar');
            close(flows.gridToHome + flows.gridToBattery, gridImport, 'import');
            close(flows.batteryToHome + flows.batteryToGrid, discharge, 'discharge');
        }
    });

    it('calculates the feed-in if nothing measures it', () => {
        const flows = splitFlows({ ...none, solar: 5, gridExport: null, home: 2 });
        assert.strictEqual(flows.gridExport, 3);
        assert.strictEqual(flows.solarToGrid, 3);
        assert.strictEqual(flows.solarToHome, 2);
    });
});

describe('Layout of the energy flow', () => {
    const house = { solar: true, grid: true, battery: true, consumers: 3 };

    it('puts the consumers below the drawing on a phone', () => {
        assert.strictEqual(getFlowLayout(house, 766, 360).narrow, false);
        assert.strictEqual(getFlowLayout(house, 346, 430).narrow, true);
    });

    it('keeps every consumer inside the drawing and apart from the others', () => {
        for (const consumers of [0, 1, 2, 3, 4, 6, 12]) {
            for (const [width, height] of [
                [766, 360],
                [346, 430],
            ]) {
                const { viewBox, tiles, narrow } = getFlowLayout({ ...house, consumers }, width, height);
                assert.strictEqual(tiles.length, consumers);
                tiles.forEach((tile, i) => {
                    assert.ok(tile.x >= viewBox[0] && tile.x + tile.width <= viewBox[0] + viewBox[2], `x ${consumers}`);
                    assert.ok(tile.y >= viewBox[1] && tile.y + tile.height <= viewBox[1] + viewBox[3], `y ${consumers}`);
                    if (i && !narrow) {
                        assert.ok(tile.y >= tiles[i - 1].y + tiles[i - 1].height, `overlap ${consumers}`);
                    }
                });
            }
        }
    });

    it('only has ways between what the house has', () => {
        const names = parts => getFlowLayout({ ...house, ...parts }, 766, 360).ways.map(way => way.name);
        assert.strictEqual(names({}).length, 7);
        assert.deepStrictEqual(names({ battery: false }), ['gridToHome', 'solarToHome', 'solarToGrid']);
        assert.deepStrictEqual(names({ battery: false, solar: false }), ['gridToHome']);
    });

    it('leaves a gap for the number on every way', () => {
        for (const width of [766, 346]) {
            getFlowLayout(house, width, 430).ways.forEach(way => {
                const cut = cutWay(way, 50, 22);
                assert.strictEqual(cut.paths.length, 2, way.name);
                assert.ok(cut.gap[0] >= 0 && cut.gap[0] < cut.gap[1] && cut.gap[1] <= 1, way.name);
            });
        }
    });
});

describe('Layout of the bands', () => {
    const nodes = [
        { id: 'solar', column: 0, value: 4850 },
        { id: 'home', column: 1, value: 3310 },
        { id: 'export', column: 1, value: 940 },
        { id: 'charge', column: 1, value: 600 },
        ...[1960, 880, 310, 85, 75].map((value, i) => ({ id: `c${i}`, column: 2, value })),
    ];
    const links = [
        { from: 'solar', to: 'home', value: 3310 },
        { from: 'solar', to: 'export', value: 940 },
        { from: 'solar', to: 'charge', value: 600 },
        ...nodes.slice(4).map(({ id, value }) => ({ from: 'home', to: id, value })),
    ];

    it('fits into the height and leaves room for every text', () => {
        for (const height of [120, 240, 600]) {
            const layout = getSankeyLayout(nodes, links, height, 20);
            [0, 1, 2].forEach(column => {
                const own = layout.nodes.filter(node => node.column === column);
                own.forEach((node, i) => {
                    if (height > 150) {
                        assert.ok(node.y >= -0.01 && node.y + node.height <= height + 0.01, `${node.id} at ${height}`);
                    }
                    if (i) {
                        const before = own[i - 1];
                        const distance = node.y + node.height / 2 - (before.y + before.height / 2);
                        assert.ok(distance >= 20, `${node.id} at ${height}: ${distance}`);
                    }
                });
            });
        }
    });

    it('bands are as thick as their values on both sides and fill their bar', () => {
        const layout = getSankeyLayout(nodes, links, 300, 20);
        const solar = layout.nodes.find(node => node.id === 'solar');
        const scale = solar.height / solar.value;
        layout.links
            .filter(link => link.from === 'solar')
            .forEach(link => {
                close(link.height1, link.value * scale, `${link.to} left`);
                close(link.height2, link.value * scale, `${link.to} right`);
            });
    });

    it('consumers that measure more than the house stay within its bar', () => {
        const layout = getSankeyLayout(
            [
                { id: 'home', column: 0, value: 100 },
                { id: 'a', column: 1, value: 90 },
                { id: 'b', column: 1, value: 60 },
            ],
            [
                { from: 'home', to: 'a', value: 90 },
                { from: 'home', to: 'b', value: 60 },
            ],
            200,
            20,
        );
        const home = layout.nodes[0];
        const end = Math.max(...layout.links.map(link => link.y1 + link.height1));
        assert.ok(end <= home.y + home.height + 1e-9);
    });

    it('copes with nothing at all', () => {
        assert.deepStrictEqual(getSankeyLayout([], [], 200, 20), { nodes: [], links: [] });
    });
});

describe('Energy of a period', () => {
    const DAY = 86_400_000;

    /** A counter that is only logged once a day at noon and grows by 10 each time */
    function createSocket(log) {
        return {
            getHistory: (id, options) => {
                log.push({ id, options });
                const count = options.intervalBorders ? options.intervalBorders.length - 1 : options.count;
                const step = (options.end + 1 - options.start) / options.count;
                const borders =
                    options.intervalBorders || Array.from({ length: count + 1 }, (_, i) => options.start + i * step);
                const values = [];
                for (let i = 0; i < count; i++) {
                    const noon = new Date(borders[i + 1] - 1);
                    noon.setHours(12, 0, 0, 0);
                    if (noon.getTime() >= borders[i]) {
                        values.push({ ts: noon.getTime(), val: Math.round(noon.getTime() / DAY) * 10 });
                    }
                }
                return Promise.resolve(values);
            },
        };
    }
    const request = { instance: 'history.0', aggregate: 'max', difference: true };

    it('reads a day in one piece, and longer periods by days or months', () => {
        const start = new Date(2026, 5, 18, 9).getTime();
        assert.deepStrictEqual(getTotalBorders('day', start), [
            new Date(2026, 5, 18).getTime(),
            new Date(2026, 5, 19).getTime(),
        ]);
        assert.strictEqual(getTotalBorders('week', start).length, 8);
        assert.strictEqual(getTotalBorders('month', start).length, 31);
        assert.strictEqual(getTotalBorders('year', start).length, 13);
    });

    it('finds the energy of a day even if the counter had no value in the hour before', async () => {
        const start = new Date(2026, 5, 18, 9).getTime();
        const socket = createSocket([]);
        assert.strictEqual(await readPeriodTotal({ ...request, socket, id: 'a', start, interval: 'day' }), 10);
        assert.strictEqual(await readPeriodTotal({ ...request, socket, id: 'a', start, interval: 'week' }), 70);
        assert.strictEqual(await readPeriodTotal({ ...request, socket, id: 'a', start, interval: 'month' }), 300);
        assert.strictEqual(await readPeriodTotal({ ...request, socket, id: 'a', start, interval: 'year' }), 3650);
    });

    it('asks only once if several widgets want the same', async () => {
        const log = [];
        const socket = createSocket(log);
        const start = new Date(2026, 6, 1).getTime();
        const ids = ['b', 'c', 'b', 'c', 'b'];
        await Promise.all(ids.map(id => readPeriodTotal({ ...request, socket, id, start, interval: 'day' })));
        assert.deepStrictEqual(log.map(({ id }) => id).sort(), ['b', 'c']);
    });

    it('never asks for more than three at the same time', async () => {
        let open = 0;
        let most = 0;
        const socket = {
            getHistory: async () => {
                most = Math.max(most, ++open);
                await new Promise(resolve => setTimeout(resolve, 5));
                open--;
                return [];
            },
        };
        const ids = Array.from({ length: 12 }, (_, i) => `d${i}`);
        const totals = await Promise.all(
            ids.map(id => readPeriodTotal({ ...request, socket, id, start: 0, interval: 'day' })),
        );
        assert.strictEqual(most, 3);
        // No data is not the same as no energy
        assert.ok(totals.every(total => total === null));
    });
});

describe('Written values', () => {
    const digits = text => text.replace(/[.,]/g, '.').replace('\u00A0', ' ');

    it('W becomes kW from 1000 on', () => {
        assert.strictEqual(digits(formatValue(466.4, 'W')), '466 W');
        assert.strictEqual(digits(formatValue(999.6, 'W')), '1.00 kW');
        assert.strictEqual(digits(formatValue(-3312, 'W')), '−3.31 kW');
    });

    it('other units keep their decimals', () => {
        assert.strictEqual(digits(formatValue(12.46, 'kWh', 1)), '12.5 kWh');
        assert.strictEqual(digits(formatValue(-0.001, 'kWh', 1)), '0.0 kWh');
        assert.strictEqual(digits(formatValue(7, '', 0)), '7');
        assert.strictEqual(formatValue(null, 'kWh'), '--');
    });
});
