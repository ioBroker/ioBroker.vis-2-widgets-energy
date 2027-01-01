/** What a single piece of a bar gets beside its color: the echarts `itemStyle` of a data item */
export interface BarShape {
    /** Top left, top right, bottom right, bottom left in pixels */
    borderRadius?: [number, number, number, number];
    opacity?: number;
}

/** A piece at the end of a bar thinner than this has no room for a round corner, in pixels */
const MIN_PIECE_PX = 1.5;

/** What the axes take from the height of the chart, roughly: the labels below and the unit or the legend above */
const AXES_PX = 70;

/** The pieces above (`1`) or below (`-1`) the zero line have nothing in common, each side has an end of its own */
const SIDES = [1, -1];

/**
 * Get the pixels one unit is high. It is an estimate, because echarts rounds the ends of the axis afterwards.
 *
 * @param values - the values to draw as `values[series][bar]`
 * @param stacked - whether the series are stacked on top of each other
 * @param height - height of the chart in pixels
 * @returns Pixels per unit
 */
function getScale(values: number[][], stacked: boolean, height: number): number {
    // A value axis of bars always contains the zero
    let max = 0;
    let min = 0;
    const count = Math.max(0, ...values.map(series => series.length));
    for (let bar = 0; bar < count; bar++) {
        let above = 0;
        let below = 0;
        for (const series of values) {
            const value = series[bar] || 0;
            if (value > 0) {
                above = stacked ? above + value : Math.max(above, value);
            } else {
                below = stacked ? below + value : Math.min(below, value);
            }
        }
        max = Math.max(max, above);
        min = Math.min(min, below);
    }
    return Math.max(height - AXES_PX, 1) / (max - min || 1);
}

/**
 * Round the ends of the bars.
 *
 * echarts only knows the corners of the single pieces. Rounding all of them would leave gaps between the colors
 * of a stacked bar, so only the outermost piece is rounded: the last one above the zero line at its top and the
 * last one below it at its bottom. Which one that is differs from bar to bar, as a value can be 0.
 *
 * The outermost piece is often thinner than a pixel, e.g. the few watt-hours from the grid on a sunny day. The bar
 * would end square then, so the next piece is rounded and the thin one is not drawn. Its value is still in the
 * tooltip.
 *
 * @param values - the visible values to draw as `values[series][bar]`; a hidden series is an empty array
 * @param options - how the bars are drawn
 * @param options.radius - radius of the corners in pixels, 0 for square bars
 * @param options.stacked - whether the series are stacked on top of each other
 * @param options.height - height of the chart in pixels
 * @returns The shapes as `shapes[series][bar]`, `undefined` where a piece stays as it is
 */
export function getBarShapes(
    values: number[][],
    options: { radius: number; stacked: boolean; height: number },
): (BarShape | undefined)[][] {
    const shapes: (BarShape | undefined)[][] = values.map(series => series.map(() => undefined));
    const { radius, stacked, height } = options;
    if (!(radius > 0)) {
        return shapes;
    }

    const round = (side: number): BarShape => ({
        borderRadius: side > 0 ? [radius, radius, 0, 0] : [0, 0, radius, radius],
    });

    if (!stacked) {
        return values.map(series => series.map(value => (value ? round(Math.sign(value)) : undefined)));
    }

    const scale = getScale(values, stacked, height);
    const count = Math.max(0, ...values.map(series => series.length));
    for (let bar = 0; bar < count; bar++) {
        for (const side of SIDES) {
            const thin: number[] = [];
            let size = 0;
            // From the end of the bar to the zero line
            for (let series = values.length - 1; series >= 0; series--) {
                const value = (values[series][bar] || 0) * side;
                if (value <= 0) {
                    continue;
                }
                size += value * scale;
                if (size >= MIN_PIECE_PX) {
                    shapes[series][bar] = round(side);
                    thin.forEach(index => (shapes[index][bar] = { opacity: 0 }));
                    break;
                }
                thin.push(series);
            }
        }
    }

    return shapes;
}
