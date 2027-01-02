/** The symbols of the energy widgets: lines in a box of 24 x 24 */
const PATHS = {
    solar: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
    grid: 'M8.5 21L12 3l3.5 18M6 9h12M4.5 13.5h15M7.6 13.5l7.2 7M16.4 13.5l-7.2 7',
    battery:
        'M8 6h8a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-12A1.5 1.5 0 0 1 8 6zM10 6V3.5h4V6M12.6 9.5l-2.3 4h3.4l-2.3 4',
    home: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',
    consumer: 'M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5',
};

export type IconName = keyof typeof PATHS;

/**
 * Build one of the symbols as an image
 *
 * @param name - the symbol
 * @returns The data URL of an SVG that takes the color of its surroundings
 */
function getIcon(name: IconName): string {
    return `data:image/svg+xml;base64,${window.btoa(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`,
    )}`;
}

const cache: Record<string, string> = {};

/**
 * Color a symbol.
 *
 * `currentColor` means nothing inside an image, neither in `<img>` nor in an SVG `<image>`, so the color is written
 * into the picture itself. Pictures that are no SVG, or that are addressed by a URL, stay as they are.
 *
 * @param icon - the picture of the user, empty for the one of this set
 * @param fallback - the symbol if there is no picture
 * @param color - the color of the symbol
 * @returns The address of the picture
 */
export function tintIcon(icon: string | null | undefined, fallback: IconName, color: string): string {
    const source = icon || getIcon(fallback);
    const prefix = 'data:image/svg+xml;base64,';
    if (!source.startsWith(prefix)) {
        return source;
    }
    const key = `${color}|${source}`;
    if (!cache[key]) {
        try {
            // Through the bytes, because `atob()` alone breaks every letter outside of Latin-1
            const bytes = Uint8Array.from(window.atob(source.substring(prefix.length)), char => char.charCodeAt(0));
            const svg = new TextDecoder().decode(bytes).replaceAll('currentColor', color);
            const encoded = Array.from(new TextEncoder().encode(svg), byte => String.fromCharCode(byte)).join('');
            cache[key] = prefix + window.btoa(encoded);
        } catch {
            cache[key] = source;
        }
    }
    return cache[key];
}
