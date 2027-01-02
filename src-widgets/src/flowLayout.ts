import type { EnergyFlows } from './Flows';

/** Where the energy comes from or goes to */
export type NodeName = 'solar' | 'grid' | 'battery' | 'home';

export type WayName = Exclude<keyof EnergyFlows, 'home' | 'gridImport' | 'gridExport'>;

export interface FlowNode {
    x: number;
    y: number;
    radius: number;
}

/** A tile with a consumer behind the house */
export interface FlowTile {
    x: number;
    y: number;
    width: number;
    height: number;
    /** The line from the house to it, empty if the tiles stand below the drawing */
    path: string;
}

/** A piece of a connection: a straight line, or a quarter of a circle */
type Piece =
    | { type: 'line'; x1: number; y1: number; x2: number; y2: number }
    | { type: 'arc'; x1: number; y1: number; x2: number; y2: number; radius: number; sweep: 0 | 1 };

export interface FlowWay {
    name: WayName;
    pieces: Piece[];
    /** Where the number stands */
    label: { x: number; y: number };
}

export interface FlowLayout {
    /** The visible part of the drawing: x, y, width and height */
    viewBox: [number, number, number, number];
    nodes: Partial<Record<NodeName, FlowNode>>;
    ways: FlowWay[];
    tiles: FlowTile[];
    /** Whether the tiles stand below the drawing and not at its side */
    narrow: boolean;
}

export interface FlowParts {
    solar: boolean;
    grid: boolean;
    battery: boolean;
    /** The number of consumers */
    consumers: number;
}

const TILE_HEIGHT = 58;
const TILE_GAP = 9;
/** Tiles next to each other on a narrow screen */
const TILES_IN_ROW = 3;

const line = (x1: number, y1: number, x2: number, y2: number): Piece => ({ type: 'line', x1, y1, x2, y2 });
const arc = (x1: number, y1: number, x2: number, y2: number, radius: number, sweep: 0 | 1): Piece => ({
    type: 'arc',
    x1,
    y1,
    x2,
    y2,
    radius,
    sweep,
});

const round = (value: number): number => Math.round(value * 100) / 100;

function getLength(piece: Piece): number {
    return piece.type === 'line'
        ? Math.abs(piece.x2 - piece.x1) + Math.abs(piece.y2 - piece.y1)
        : (Math.PI * piece.radius) / 2;
}

/**
 * Write pieces as an SVG path
 *
 * @param pieces - the pieces, each starts where the one before it ended
 * @returns The `d` attribute
 */
export function getPath(pieces: Piece[]): string {
    return pieces
        .map((piece, i) => {
            const start = i ? '' : `M${round(piece.x1)} ${round(piece.y1)}`;
            const end = `${round(piece.x2)} ${round(piece.y2)}`;
            return piece.type === 'line'
                ? `${start}L${end}`
                : `${start}A${piece.radius} ${piece.radius} 0 0 ${piece.sweep} ${end}`;
        })
        .join('');
}

/** A connection with a gap for its number */
export interface CutWay {
    /** The line in front of and behind the gap */
    paths: string[];
    /** The whole line, for the moving dots */
    path: string;
    length: number;
    /** Begin and end of the gap as a share of the length */
    gap: [number, number];
}

/**
 * Cut a gap for the number into a connection.
 *
 * A number on a background of its own would need to know the color of the page under the widget.
 *
 * @param way - the connection
 * @param width - width of the number
 * @param height - height of the number
 * @returns The two parts of the line
 */
export function cutWay(way: FlowWay, width: number, height: number): CutWay {
    const { x, y } = way.label;
    const length = way.pieces.reduce((sum, piece) => sum + getLength(piece), 0);
    const path = getPath(way.pieces);
    let done = 0;

    for (let i = 0; i < way.pieces.length; i++) {
        const piece = way.pieces[i];
        const own = getLength(piece);
        if (piece.type === 'line') {
            const horizontal = piece.y1 === piece.y2;
            const inside = horizontal
                ? y === piece.y1 && x >= Math.min(piece.x1, piece.x2) && x <= Math.max(piece.x1, piece.x2)
                : x === piece.x1 && y >= Math.min(piece.y1, piece.y2) && y <= Math.max(piece.y1, piece.y2);
            if (inside) {
                const middle = horizontal ? Math.abs(x - piece.x1) : Math.abs(y - piece.y1);
                const half = (horizontal ? width : height) / 2;
                const from = Math.max(middle - half, 0);
                const to = Math.min(middle + half, own);
                const at = (distance: number): [number, number] => [
                    piece.x1 + ((piece.x2 - piece.x1) * distance) / (own || 1),
                    piece.y1 + ((piece.y2 - piece.y1) * distance) / (own || 1),
                ];
                return {
                    paths: [
                        getPath([...way.pieces.slice(0, i), line(piece.x1, piece.y1, ...at(from))]),
                        getPath([line(...at(to), piece.x2, piece.y2), ...way.pieces.slice(i + 1)]),
                    ],
                    path,
                    length,
                    gap: [(done + from) / length, (done + to) / length],
                };
            }
        }
        done += own;
    }

    return { paths: [path], path, length, gap: [1, 1] };
}

/** The corners of the drawing: the same plan with other distances */
interface Plan {
    solar: FlowNode;
    grid: FlowNode;
    battery: FlowNode;
    home: FlowNode;
    /** Radius of the corners of the lines */
    corner: number;
    labels: { left: number; right: number; down: number };
}

const WIDE: Plan = {
    solar: { x: 292, y: 54, radius: 49 },
    grid: { x: 54, y: 176, radius: 49 },
    battery: { x: 292, y: 298, radius: 49 },
    home: { x: 498, y: 176, radius: 58 },
    corner: 44,
    labels: { left: 158, right: 416, down: 139 },
};

const NARROW: Plan = {
    solar: { x: 148, y: 46, radius: 45 },
    grid: { x: 46, y: 166, radius: 45 },
    battery: { x: 148, y: 286, radius: 45 },
    home: { x: 282, y: 166, radius: 54 },
    corner: 36,
    labels: { left: 92, right: 219, down: 127 },
};

function getWays(plan: Plan, parts: FlowParts, narrow: boolean): FlowWay[] {
    const { solar, grid, battery, home, corner, labels } = plan;
    const ways: FlowWay[] = [];
    // The ring of the house is as thick as its stroke, the line ends at its outer edge
    const ring = home.radius + 3;

    if (parts.grid) {
        ways.push({
            name: 'gridToHome',
            pieces: [line(grid.x + grid.radius, grid.y, home.x - ring, grid.y)],
            // To the left of the line from the roof to the battery, if there is one
            label: {
                x: parts.solar || parts.battery ? (narrow ? 119 : 200) : (grid.x + grid.radius + home.x - ring) / 2,
                y: grid.y,
            },
        });
    }
    if (parts.battery) {
        ways.push({
            name: 'batteryToHome',
            pieces: [
                line(battery.x + battery.radius, battery.y, home.x - corner, battery.y),
                arc(home.x - corner, battery.y, home.x, battery.y - corner, corner, 0),
                line(home.x, battery.y - corner, home.x, home.y + ring),
            ],
            label: { x: labels.right, y: battery.y },
        });
    }
    if (parts.solar) {
        ways.push({
            name: 'solarToHome',
            pieces: [
                line(solar.x + solar.radius, solar.y, home.x - corner, solar.y),
                arc(home.x - corner, solar.y, home.x, solar.y + corner, corner, 1),
                line(home.x, solar.y + corner, home.x, home.y - ring),
            ],
            label: { x: labels.right, y: solar.y },
        });
    }
    if (parts.solar && parts.battery) {
        ways.push({
            name: 'solarToBattery',
            pieces: [line(solar.x, solar.y + solar.radius, solar.x, battery.y - battery.radius)],
            label: { x: solar.x, y: labels.down },
        });
    }
    if (parts.solar && parts.grid) {
        const first = line(solar.x - solar.radius, solar.y, grid.x + corner, solar.y);
        const last = line(grid.x, solar.y + corner, grid.x, grid.y - grid.radius);
        ways.push({
            name: 'solarToGrid',
            pieces: [first, arc(grid.x + corner, solar.y, grid.x, solar.y + corner, corner, 0), last],
            // On a narrow screen the line to the left is too short for a number, so it stands on the way down
            label: narrow ? { x: grid.x, y: solar.y + corner + 16 } : { x: labels.left, y: solar.y },
        });
    }
    if (parts.battery && parts.grid) {
        const label = narrow ? { x: grid.x, y: battery.y - corner - 16 } : { x: labels.left, y: battery.y };
        ways.push({
            name: 'gridToBattery',
            pieces: [
                line(grid.x, grid.y + grid.radius, grid.x, battery.y - corner),
                arc(grid.x, battery.y - corner, grid.x + corner, battery.y, corner, 0),
                line(grid.x + corner, battery.y, battery.x - battery.radius, battery.y),
            ],
            label,
        });
        ways.push({
            name: 'batteryToGrid',
            pieces: [
                line(battery.x - battery.radius, battery.y, grid.x + corner, battery.y),
                arc(grid.x + corner, battery.y, grid.x, battery.y - corner, corner, 1),
                line(grid.x, battery.y - corner, grid.x, grid.y + grid.radius),
            ],
            label,
        });
    }
    return ways;
}

function build(parts: FlowParts, narrow: boolean): FlowLayout {
    const plan = narrow ? NARROW : WIDE;
    const nodes: FlowLayout['nodes'] = { home: plan.home };
    (['solar', 'grid', 'battery'] as const).forEach(name => {
        if (parts[name]) {
            nodes[name] = plan[name];
        }
    });

    // Without a roof or a battery there is nothing above or below the house
    const used = Object.values(nodes);
    let top = Math.min(...used.map(node => node.y - node.radius)) - 5;
    let bottom = Math.max(...used.map(node => node.y + node.radius)) + 5;
    const left = Math.min(...used.map(node => node.x - node.radius)) - 5;
    let right = plan.home.x + plan.home.radius + 5;

    const tiles: FlowTile[] = [];
    if (narrow) {
        const width = 112;
        for (let i = 0; i < parts.consumers; i++) {
            const row = Math.floor(i / TILES_IN_ROW);
            tiles.push({
                x: (i % TILES_IN_ROW) * (width + 5),
                y: bottom + 28 + row * (62 + 5),
                width,
                height: 62,
                path: '',
            });
        }
        if (tiles.length) {
            bottom = tiles[tiles.length - 1].y + 62 + 1;
            right = Math.max(right, 347);
        }
        return { viewBox: [Math.min(left, 0), top, right - Math.min(left, 0), bottom - top], nodes, ways: getWays(plan, parts, true), tiles, narrow };
    }

    if (parts.consumers) {
        const { x: homeX, y: homeY, radius } = plan.home;
        // Up to three stand as far apart as the circles, more of them move together and then out of the drawing
        const step = Math.max(TILE_HEIGHT + TILE_GAP, parts.consumers > 3 ? 244 / (parts.consumers - 1) : 122);
        const first = homeY - ((parts.consumers - 1) * step) / 2;
        for (let i = 0; i < parts.consumers; i++) {
            const y = first + i * step;
            const start = homeX + radius + 4;
            tiles.push({
                x: 608,
                y: y - TILE_HEIGHT / 2,
                width: 158,
                height: TILE_HEIGHT,
                path: y === homeY ? `M${start} ${y}H608` : `M${start} ${homeY}C${start + 24} ${homeY} 574 ${round(y)} 608 ${round(y)}`,
            });
        }
        top = Math.min(top, tiles[0].y - 1);
        bottom = Math.max(bottom, tiles[tiles.length - 1].y + TILE_HEIGHT + 1);
        right = 767;
    }

    return { viewBox: [left, top, right - left, bottom - top], nodes, ways: getWays(plan, parts, false), tiles, narrow };
}

/**
 * Arrange the energy flow in a widget.
 *
 * There are two plans: one with the consumers at the side and one for a phone with the consumers below. The one in
 * which the texts get larger is taken.
 *
 * @param parts - what the house has
 * @param width - width of the widget in pixels
 * @param height - height of the widget in pixels
 * @returns The layout
 */
export function getFlowLayout(parts: FlowParts, width: number, height: number): FlowLayout {
    const wide = build(parts, false);
    const narrow = build(parts, true);
    const scale = ({ viewBox }: FlowLayout): number => Math.min(width / viewBox[2], height / viewBox[3]);
    return scale(narrow) > scale(wide) * 1.05 ? narrow : wide;
}
