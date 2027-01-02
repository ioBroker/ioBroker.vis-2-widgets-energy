import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo } from '@iobroker/types-vis-2';

import BalanceWidget, { type Balance, type BalanceRxData } from './BalanceWidget';
import type { PeriodState } from './PeriodWidget';
import type { EnergyFlows } from './Flows';
import { fitText, getTextWidth } from './Format';
import Generic from './Generic';
import { COLORS, getLook, type Look } from './Look';
import { getSankeyLayout, type SankeyLink, type SankeyNode } from './sankeyLayout';
import { SizeWatcher } from './SizeWatcher';

interface EnergySankeyRxData extends BalanceRxData {
    sort: 'none' | 'asc' | 'desc';
}

interface EnergySankeyState extends PeriodState {
    width?: number;
    height?: number;
}

/** A bar with everything that is written beside it */
interface Bar extends SankeyNode {
    name: string;
    color: string;
}

const styles: Record<string, React.CSSProperties> = {
    content: {
        width: '100%',
        height: '100%',
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
        transition: 'opacity 0.3s',
    },
    svg: {
        display: 'block',
        fontFamily: 'inherit',
    },
    empty: {
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
    },
};

/** Width of a bar */
const BAR = 12;

/** Under this width name and value stand in two lines */
const NARROW = 620;

/** Where the energy comes from and where it goes, as bands as thick as their values */
class EnergySankey extends BalanceWidget<EnergySankeyRxData, EnergySankeyState> {
    private readonly refContent: React.RefObject<HTMLDivElement | null> = React.createRef();

    /** The font the page gives to the widget, needed to measure the texts */
    private fontFamily = '';

    private readonly sizeWatcher = new SizeWatcher((width, height) => {
        if (width && height && (width !== this.state.width || height !== this.state.height)) {
            this.fontFamily = this.refContent.current
                ? window.getComputedStyle(this.refContent.current).fontFamily
                : this.fontFamily;
            this.setState({ width, height });
        }
    });

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplEnergy2EnergySankey',
            visSet: 'vis-2-widgets-energy',
            visWidgetLabel: 'energy_sankey', // Label of widget
            visHelp: 'help_energy_sankey', // Description in the palette
            visName: 'Energy sankey',
            visAttrs: [
                {
                    name: 'common',
                    fields: [
                        {
                            name: 'noCard',
                            label: 'without_card',
                            type: 'checkbox',
                            tooltip: 'without_card_tooltip',
                        },
                        {
                            name: 'widgetTitle',
                            label: 'name',
                            tooltip: 'widget_title_tooltip',
                            hidden: '!!data.noCard',
                        },
                        BalanceWidget.getSourceField(),
                        ...BalanceWidget.getValueFields(),
                        {
                            name: 'sort',
                            label: 'sort',
                            type: 'select',
                            tooltip: 'sankey_sort_tooltip',
                            default: 'desc',
                            options: [
                                { value: 'none', label: 'sort_none' },
                                { value: 'desc', label: 'sort_desc' },
                                { value: 'asc', label: 'sort_asc' },
                            ],
                        },
                    ],
                },
                ...BalanceWidget.getBalanceGroups(false),
                BalanceWidget.getPeriodGroup(),
            ],
            visDefaultStyle: {
                width: 640,
                height: 240,
                position: 'relative',
            },
            visDefaultGrid: { columns: 'full', rows: 4 },
            visPrev: 'widgets/vis-2-widgets-energy/img/prev_energy_sankey.png',
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return EnergySankey.getWidgetInfo();
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.sizeWatcher.observe(this.refContent.current);
    }

    componentDidUpdate(prevProps: any, prevState: any): void {
        super.componentDidUpdate(prevProps, prevState);
        this.sizeWatcher.observe(this.refContent.current);
    }

    componentWillUnmount(): void {
        this.sizeWatcher.disconnect();
        super.componentWillUnmount();
    }

    /**
     * Get the bars and the bands
     *
     * @param balance - what flows
     */
    private getData(balance: Balance): { bars: Bar[]; links: SankeyLink[] } {
        const { flows, consumers } = balance;
        const data = this.state.rxData;
        const threshold = this.getThreshold();
        const solarColor = data.solarColor || COLORS.solar;
        const gridColor = data.gridColor || COLORS.grid;
        const batteryColor = data.batteryColor || COLORS.battery;
        const gridName = data.gridName || Generic.t('grid');
        const batteryName = data.batteryName || Generic.t('battery_node');

        const ways: [keyof EnergyFlows, string, string][] = [
            ['solarToHome', 'solar', 'home'],
            ['solarToGrid', 'solar', 'export'],
            ['solarToBattery', 'solar', 'charge'],
            ['batteryToHome', 'discharge', 'home'],
            ['batteryToGrid', 'discharge', 'export'],
            ['gridToHome', 'import', 'home'],
            ['gridToBattery', 'import', 'charge'],
        ];
        const links: SankeyLink[] = ways
            .map(([way, from, to]) => ({ from, to, value: flows[way] }))
            .filter(link => link.value >= threshold);

        const getSum = (end: 'from' | 'to', id: string): number =>
            links.reduce((sum, link) => (link[end] === id ? sum + link.value : sum), 0);

        const bars: Bar[] = [
            {
                id: 'solar',
                column: 0,
                value: getSum('from', 'solar'),
                name: data.solarName || Generic.t('solar'),
                color: solarColor,
            },
            { id: 'discharge', column: 0, value: getSum('from', 'discharge'), name: batteryName, color: batteryColor },
            { id: 'import', column: 0, value: getSum('from', 'import'), name: gridName, color: gridColor },
            {
                id: 'home',
                column: 1,
                value: getSum('to', 'home'),
                name: data.homeName || Generic.t('house'),
                color: COLORS.consumer,
            },
            {
                id: 'export',
                column: 1,
                value: getSum('to', 'export'),
                name: Generic.t('grid_export'),
                color: gridColor,
            },
            {
                id: 'charge',
                column: 1,
                value: getSum('to', 'charge'),
                name: data.batteryName || Generic.t('battery_charge'),
                color: batteryColor,
            },
        ];

        const used = consumers
            .map((consumer, i) => ({ ...consumer, id: `consumer${i}`, value: consumer.value || 0 }))
            .filter(consumer => consumer.value >= threshold);
        if (data.sort === 'desc' || data.sort === 'asc') {
            used.sort((a, b) => (data.sort === 'asc' ? a.value - b.value : b.value - a.value));
        }
        used.forEach(({ id, name, value, color }) => {
            bars.push({ id, column: 2, value, name, color: color === COLORS.consumer ? COLORS.highlight : color });
            links.push({ from: 'home', to: id, value });
        });

        return { bars: bars.filter(bar => bar.value > 0), links };
    }

    private renderChart(bars: Bar[], links: SankeyLink[], look: Look): React.JSX.Element {
        const width = this.state.width || 640;
        const height = this.state.height || 240;
        const narrow = width < NARROW;
        const nameSize = narrow ? 12 : 14;
        const textHeight = narrow ? 32 : 20;
        const last = Math.max(...bars.map(bar => bar.column));
        const measure = (text: string): number => getTextWidth(text, nameSize, this.fontFamily);

        // The texts of the last column stand behind its bars and have to fit in there
        const texts = bars
            .filter(bar => bar.column === last)
            .map(bar =>
                narrow
                    ? Math.max(measure(bar.name), measure(this.format(bar.value)))
                    : measure(`${bar.name} ${this.format(bar.value)}`),
            );
        const room = Math.min(Math.max(...texts, 40) + 14, width * 0.45);
        const end = width - room - BAR;
        const positions = last === 2 ? [0, Math.round(end * 0.46), end] : [0, end];

        const layout = getSankeyLayout(bars, links, height - 2, textHeight);
        const infos = new Map(bars.map(bar => [bar.id, bar]));
        const columnOf = (id: string): number => infos.get(id)?.column ?? 0;
        // Two widgets on one page must not share the names of their gradients
        const prefix = `energy-sankey-${this.props.id.replace(/\W/g, '_')}`;

        return (
            <svg
                width={width}
                height={height}
                viewBox={`0 -1 ${width} ${height}`}
                style={styles.svg}
                role="img"
                aria-label={`${Generic.t('energy_sankey')}: ${bars
                    .map(bar => `${bar.name} ${this.format(bar.value)}`)
                    .join(', ')}`}
            >
                <defs>
                    {layout.links.map((link, i) => (
                        <linearGradient
                            key={`${link.from}-${link.to}`}
                            id={`${prefix}-${i}`}
                        >
                            <stop
                                offset="0"
                                stopColor={infos.get(link.from)?.color}
                                stopOpacity={0.5}
                            />
                            <stop
                                offset="1"
                                stopColor={
                                    columnOf(link.to) === 2 && infos.get(link.to)?.color === COLORS.highlight
                                        ? COLORS.consumer
                                        : infos.get(link.to)?.color
                                }
                                stopOpacity={0.42}
                            />
                        </linearGradient>
                    ))}
                </defs>
                {layout.links.map((link, i) => {
                    const x1 = positions[columnOf(link.from)] + BAR;
                    const x2 = positions[columnOf(link.to)];
                    const middle = (x1 + x2) / 2;
                    const bottom1 = link.y1 + link.height1;
                    const bottom2 = link.y2 + link.height2;
                    return (
                        <path
                            key={`${link.from}-${link.to}`}
                            d={`M${x1} ${link.y1}C${middle} ${link.y1} ${middle} ${link.y2} ${x2} ${link.y2}V${bottom2}C${middle} ${bottom2} ${middle} ${bottom1} ${x1} ${bottom1}z`}
                            fill={`url(#${prefix}-${i})`}
                        >
                            <title>{`${infos.get(link.from)?.name} → ${infos.get(link.to)?.name}: ${this.format(link.value)}`}</title>
                        </path>
                    );
                })}
                {layout.nodes.map(node => {
                    const info = infos.get(node.id)!;
                    const x = positions[node.column];
                    const middle = node.y + node.height / 2;
                    const next = positions[node.column + 1];
                    const value = this.format(node.value);
                    const free = (next === undefined ? width : next) - x - BAR - 14;
                    const name = fitText(
                        info.name,
                        nameSize,
                        narrow ? free : free - measure(` ${value}`),
                        this.fontFamily,
                    );
                    return (
                        <g key={node.id}>
                            <rect
                                x={x}
                                y={node.y}
                                width={BAR}
                                height={node.height}
                                rx={Math.min(2, node.height / 2)}
                                fill={info.color}
                            />
                            <text
                                x={x + BAR + 10}
                                y={middle + (narrow ? -3 : 5)}
                                fontSize={nameSize}
                                // On a band the gray of the names would hardly be readable
                                fill={node.column < last ? look.text : look.secondary}
                            >
                                {narrow ? name : `${name} `}
                                <tspan
                                    fill={look.text}
                                    fontWeight={500}
                                    {...(narrow ? { x: x + BAR + 10, dy: nameSize + 2 } : undefined)}
                                >
                                    {value}
                                </tspan>
                            </text>
                        </g>
                    );
                })}
            </svg>
        );
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element | React.JSX.Element[] | null {
        super.renderWidgetBody(props);

        if (!this.refContent.current) {
            setTimeout(() => this.sizeWatcher.observe(this.refContent.current), 50);
        }

        const look = getLook(this.props.context.theme, this.props.context.themeType === 'dark');
        const { bars, links } = this.getData(this.getBalance());

        const content = (
            <div
                ref={this.refContent}
                style={{ ...styles.content, opacity: this.isOutdated() ? 0.45 : 1 }}
            >
                {!this.state.width ? null : bars.length ? (
                    this.renderChart(bars, links, look)
                ) : (
                    <div style={{ ...styles.empty, color: look.secondary }}>{Generic.t('nothing_flows')}</div>
                )}
            </div>
        );

        if (this.state.rxData.noCard || props.widget.usedInWidget) {
            return content;
        }

        return this.wrapContent(content, null, { textAlign: 'center' });
    }
}

export default EnergySankey;
