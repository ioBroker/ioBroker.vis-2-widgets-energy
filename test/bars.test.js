// The round ends of the bars of the consumption chart. Needs no build and no ioBroker.

const assert = require('node:assert');
const path = require('node:path');
const tsx = require('tsx/cjs/api');

const { getBarShapes } = tsx.require(path.join(__dirname, '..', 'src-widgets', 'src', 'Bars.ts'), __filename);

const TOP = { borderRadius: [3, 3, 0, 0] };
const BOTTOM = { borderRadius: [0, 0, 3, 3] };
const INVISIBLE = { opacity: 0 };
const _ = undefined;

/** 100 pixels for the bars, the other 70 are what the axes take */
const stacked = { radius: 3, stacked: true, height: 170 };

describe('Round ends of the bars', () => {
    it('leaves the bars as they are without a radius', () => {
        for (const radius of [0, NaN, undefined, -2]) {
            assert.deepStrictEqual(getBarShapes([[5, 0], [5, 5]], { ...stacked, radius }), [[_, _], [_, _]]);
        }
    });

    it('rounds only the outermost piece of a stacked bar', () => {
        assert.deepStrictEqual(getBarShapes([[10], [10], [10]], stacked), [[_], [_], [TOP]]);
    });

    it('finds the outermost piece for every bar on its own', () => {
        assert.deepStrictEqual(getBarShapes([[10, 10, 10], [10, 10, 0], [10, 0, 0]], stacked), [
            [_, _, TOP],
            [_, TOP, _],
            [TOP, _, _],
        ]);
    });

    it('rounds a bar with both signs at its top and at its bottom', () => {
        assert.deepStrictEqual(getBarShapes([[10], [10], [-10], [-10]], stacked), [[_], [TOP], [_], [BOTTOM]]);
    });

    it('rounds the next piece if the outermost one is thinner than a pixel', () => {
        // 100 units on 100 pixels
        assert.deepStrictEqual(getBarShapes([[60, 60], [40, 20], [0.5, 20]], stacked), [
            [_, _],
            [TOP, _],
            [INVISIBLE, TOP],
        ]);
    });

    it('adds thin pieces up, so that never more than 1.5 pixels are missing', () => {
        assert.deepStrictEqual(getBarShapes([[98], [1], [1]], stacked), [[_], [TOP], [INVISIBLE]]);
        assert.deepStrictEqual(getBarShapes([[99], [0.5], [0.5]], stacked), [[TOP], [INVISIBLE], [INVISIBLE]]);
    });

    it('keeps a bar that is as a whole thinner than that', () => {
        assert.deepStrictEqual(getBarShapes([[100, 0.5], [0, 0.5]], stacked), [[TOP, _], [_, _]]);
    });

    it('ignores a series hidden in the legend', () => {
        assert.deepStrictEqual(getBarShapes([[10], [10], []], stacked), [[_], [TOP], []]);
    });

    it('rounds every bar if they stand next to each other', () => {
        assert.deepStrictEqual(getBarShapes([[10, 0], [-10, 5]], { ...stacked, stacked: false }), [
            [TOP, _],
            [BOTTOM, TOP],
        ]);
    });

    it('copes with no data at all', () => {
        assert.deepStrictEqual(getBarShapes([], stacked), []);
        assert.deepStrictEqual(getBarShapes([[], []], stacked), [[], []]);
    });
});
