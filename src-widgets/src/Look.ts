/**
 * The colors the newer widgets of this set share.
 *
 * Solar, battery and grid have the same color in every widget, so a reader has to learn them once. The consumers are
 * gray: they say where the energy went and not where it came from.
 */
export const COLORS = {
    solar: '#d98a00',
    battery: '#1aa57f',
    grid: '#3b82f6',
    consumer: '#5d6c82',
    highlight: '#a9b8cd',
};

/** The parts of the theme used here */
interface ThemeLike {
    palette: { text: { primary: string; secondary: string } };
}

export interface Look {
    /** The values */
    text: string;
    /** The names */
    secondary: string;
    /** The background of a tile, slightly lighter or darker than what it lies on */
    tile: string;
    /** The border of a tile and the lines of a table */
    line: string;
    /** The plate under an icon and the empty part of a bar */
    plate: string;
    /** A connection where nothing flows */
    idle: string;
}

/**
 * Get the colors that fit both to a light and to a dark page.
 *
 * All the areas are transparent: the widget does not know what it lies on, as a section of a responsive view has a
 * background of its own.
 *
 * @param theme - the theme of vis-2
 * @param dark - whether it is a dark theme
 * @returns The colors
 */
export function getLook(theme: ThemeLike, dark: boolean): Look {
    return {
        text: theme.palette.text.primary,
        secondary: theme.palette.text.secondary,
        tile: dark ? 'rgba(110,145,205,0.09)' : 'rgba(93,108,130,0.07)',
        line: dark ? 'rgba(232,237,245,0.08)' : 'rgba(20,30,45,0.10)',
        plate: dark ? 'rgba(139,160,195,0.15)' : 'rgba(93,108,130,0.13)',
        idle: dark ? 'rgba(110,140,190,0.34)' : 'rgba(93,108,130,0.30)',
    };
}
