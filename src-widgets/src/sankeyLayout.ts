/** A bar in one of the columns */
export interface SankeyNode {
    id: string;
    /** 0 is the column on the left */
    column: number;
    value: number;
}

/** A band between two bars */
export interface SankeyLink {
    from: string;
    to: string;
    value: number;
}

export interface PlacedNode extends SankeyNode {
    y: number;
    height: number;
}

export interface PlacedLink extends SankeyLink {
    /** Upper edge at the left end */
    y1: number;
    /** Upper edge at the right end */
    y2: number;
    height1: number;
    height2: number;
}

/** Between two bars of a column */
const GAP = 10;

/** A bar that is thinner would not be seen at all */
const MIN_HEIGHT = 2;

/**
 * Arrange bars and bands.
 *
 * All the columns have the same scale, so a band is as thick as the value says wherever it is. Every bar gets at least
 * the room its text needs, which is why the scale has to be searched and cannot be calculated from the sums.
 *
 * @param nodes - the bars, in the order in which they are to be drawn from top to bottom
 * @param links - the bands between them
 * @param height - height of the drawing in pixels
 * @param textHeight - height of the text beside a bar
 * @returns Where everything is
 */
export function getSankeyLayout(
    nodes: SankeyNode[],
    links: SankeyLink[],
    height: number,
    textHeight: number,
): { nodes: PlacedNode[]; links: PlacedLink[] } {
    const columns: SankeyNode[][] = [];
    nodes.forEach(node => (columns[node.column] ||= []).push(node));
    const used = columns.filter(column => column);

    const getHeight = (value: number, scale: number): number => Math.max(value * scale, MIN_HEIGHT);
    const getNeed = (column: SankeyNode[], scale: number): number =>
        column.reduce((sum, node) => sum + Math.max(getHeight(node.value, scale), textHeight), 0) +
        GAP * (column.length - 1);

    const largest = Math.max(...used.map(column => column.reduce((sum, node) => sum + node.value, 0)), 0);
    let scale = largest ? height / largest : 0;
    let low = 0;
    let high = scale;
    if (used.some(column => getNeed(column, scale) > height)) {
        for (let i = 0; i < 30; i++) {
            scale = (low + high) / 2;
            if (used.some(column => getNeed(column, scale) > height)) {
                high = scale;
            } else {
                low = scale;
            }
        }
        scale = low;
    }

    const placed: PlacedNode[] = [];
    const tallest = Math.max(...used.map(column => getNeed(column, scale)), 0);
    used.forEach(column => {
        const need = getNeed(column, scale);
        // A column with a few bars stands in the middle, the others begin at the top
        let y = (tallest - need) / 2;
        column.forEach(node => {
            const own = getHeight(node.value, scale);
            const room = Math.max(own, textHeight);
            placed.push({ ...node, y: y + (room - own) / 2, height: own });
            y += room + GAP;
        });
    });

    // The bands leave and arrive in the order of the bars at their other end, so that they cross as little as possible
    const byId = new Map(placed.map(node => [node.id, node]));
    const order = (id: string): number => byId.get(id)?.y ?? 0;
    const valid = links.filter(link => link.value > 0 && byId.has(link.from) && byId.has(link.to));
    const result = valid.map(link => ({ ...link, y1: 0, y2: 0, height1: 0, height2: 0 }));

    placed.forEach(node => {
        const place = (
            own: PlacedLink[],
            other: 'from' | 'to',
            y: 'y1' | 'y2',
            size: 'height1' | 'height2',
        ): void => {
            own.sort((a, b) => order(a[other]) - order(b[other]));
            const sum = own.reduce((total, link) => total + link.value, 0);
            // Consumers that measure more than the house must not run over the end of its bar
            const factor = sum > node.value ? node.value / sum : 1;
            let done = node.y;
            own.forEach(link => {
                link[y] = done;
                link[size] = Math.max((node.height * link.value * factor) / (node.value || 1), 1);
                done += link[size];
            });
        };
        place(
            result.filter(link => link.from === node.id),
            'to',
            'y1',
            'height1',
        );
        place(
            result.filter(link => link.to === node.id),
            'from',
            'y2',
            'height2',
        );
    });

    return { nodes: placed, links: result };
}
