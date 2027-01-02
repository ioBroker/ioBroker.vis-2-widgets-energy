import { formatNumber } from './Utils';

/** Units that get a `k` in front as soon as the number has four digits */
const SCALED_UNITS: Record<string, string> = { W: 'kW', Wh: 'kWh', VA: 'kVA', VAh: 'kVAh' };

/** A real minus sign: the hyphen of `toLocaleString()` is hardly visible in front of a large number */
const withMinus = (text: string): string => text.replace(/^-/, '−');

/** A number and its unit on their own, so that the unit can be written smaller */
export interface ValueParts {
    value: string;
    unit: string;
}

/**
 * Write a power or an energy the way a person would: `466 W`, but `3,31 kW`
 *
 * @param value - the value
 * @param unit - its unit. `W` and `Wh` are shown as `kW` and `kWh` from 1000 on
 * @param decimals - decimals for every other unit
 * @returns The number and the unit it is shown in
 */
export function getValueParts(value: number | null | undefined, unit: string, decimals = 1): ValueParts {
    if (value === null || value === undefined || !Number.isFinite(value)) {
        return { value: '--', unit: '' };
    }
    const scaled = SCALED_UNITS[unit];
    if (scaled) {
        return Math.abs(Math.round(value)) >= 1000
            ? { value: withMinus(formatNumber(value / 1000, 2)), unit: scaled }
            : { value: withMinus(formatNumber(Math.round(value) || 0, 0)), unit };
    }
    // Without this a tiny negative number becomes "-0.0"
    const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals || 0;
    return { value: withMinus(formatNumber(rounded, decimals)), unit: unit || '' };
}

/**
 * Write a value with its unit
 *
 * @param value - the value
 * @param unit - its unit. `W` and `Wh` are shown as `kW` and `kWh` from 1000 on
 * @param decimals - decimals for every other unit
 * @returns E.g. `12,5 kWh`, `466 W` or `3,31 kW`
 */
export function formatValue(value: number | null | undefined, unit: string, decimals = 1): string {
    const parts = getValueParts(value, unit, decimals);
    // A no-break space: a unit alone in the next line cannot be read
    return parts.unit ? `${parts.value}\u00A0${parts.unit}` : parts.value;
}

let canvas: CanvasRenderingContext2D | null | undefined;

/**
 * Measure how wide a text gets, as SVG neither wraps nor shortens it.
 *
 * @param text - the text
 * @param fontSize - its size in pixels
 * @param fontFamily - the font of the widget
 * @returns The width in pixels
 */
export function getTextWidth(text: string, fontSize: number, fontFamily: string): number {
    canvas ??= typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    if (!canvas) {
        return text.length * fontSize * 0.6;
    }
    // The values are written a little bolder than the names, and bold is never narrower
    canvas.font = `500 ${fontSize}px ${fontFamily || 'sans-serif'}`;
    return canvas.measureText(text).width;
}

/**
 * Shorten a text that does not fit
 *
 * @param text - the text
 * @param fontSize - its size in pixels
 * @param width - the room for it in pixels
 * @param fontFamily - the font of the widget
 * @returns The text, with three dots at its end if it was too long
 */
export function fitText(text: string, fontSize: number, width: number, fontFamily: string): string {
    if (getTextWidth(text, fontSize, fontFamily) <= width) {
        return text;
    }
    let short = text;
    while (short.length > 1 && getTextWidth(`${short}…`, fontSize, fontFamily) > width) {
        short = short.slice(0, -1);
    }
    return `${short.trimEnd()}…`;
}
