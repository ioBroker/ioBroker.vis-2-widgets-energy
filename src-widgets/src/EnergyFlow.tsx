import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, WidgetData } from '@iobroker/types-vis-2';

import BalanceWidget, { type Balance, type BalanceRxData, type Consumer } from './BalanceWidget';
import type { PeriodState } from './PeriodWidget';
import Generic from './Generic';
import { cutWay, getFlowLayout, type FlowLayout, type FlowNode, type FlowTile, type WayName } from './flowLayout';
import { tintIcon, type IconName } from './Icons';
import { COLORS, getLook, type Look } from './Look';
import { SizeWatcher } from './SizeWatcher';
import { fitText, getTextWidth } from './Format';

interface EnergyFlowRxData extends BalanceRxData {
    noAnimation: boolean;
}

interface EnergyFlowState extends PeriodState {
    width?: number;
    height?: number;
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
        width: '100%',
        height: '100%',
        fontFamily: 'inherit',
    },
};

/** How far a dot moves in a second, in units of the drawing */
const DOT_SPEED = 60;

const NAME_SIZE = 13;
const VALUE_SIZE = 17;

/** Energy flow between roof, grid, battery and house, and on to the consumers behind it */
class EnergyFlow extends BalanceWidget<EnergyFlowRxData, EnergyFlowState> {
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
            id: 'tplEnergy2EnergyFlow',
            visSet: 'vis-2-widgets-energy',
            visWidgetLabel: 'energy_flow', // Label of widget
            visHelp: 'help_energy_flow', // Description in the palette
            visName: 'Energy flow',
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
                            name: 'noAnimation',
                            label: 'no_animation',
                            type: 'checkbox',
                            tooltip: 'flow_no_animation_tooltip',
                            hidden: (data: WidgetData) =>
                                data.source === 'history' || !['W', 'kW'].includes(data.unit || 'W'),
                        },
                    ],
                },
                ...BalanceWidget.getBalanceGroups(true),
                BalanceWidget.getPeriodGroup(),
            ],
            visDefaultStyle: {
                width: 640,
                height: 340,
                position: 'relative',
            },
            visDefaultGrid: { columns: 'full', rows: 6 },
            visPrev: 'widgets/vis-2-widgets-energy/img/prev_energy_flow.png',
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return EnergyFlow.getWidgetInfo();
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

    private getColor(name: 'solar' | 'grid' | 'battery'): string {
        return this.state.rxData[`${name}Color`] || COLORS[name];
    }

    /** The color of a connection is the one of its source */
    private getWayColor(name: WayName): string {
        return this.getColor(name.startsWith('solar') ? 'solar' : name.startsWith('grid') ? 'grid' : 'battery');
    }

    /**
     * Draw a symbol, a name and a value in the middle of a circle
     *
     * @param node - the circle
     * @param icon - the picture of the user
     * @param fallback - the symbol without one
     * @param color - color of the symbol
     * @param name - the name
     * @param value - the value, empty for none
     * @param look - the colors
     */
    private renderNodeText(
        node: FlowNode,
        icon: string,
        fallback: IconName,
        color: string,
        name: string,
        value: string,
        look: Look,
    ): React.JSX.Element {
        const iconSize = value ? 22 : 26;
        const room = node.radius * 2 - 14;
        // The value stands below the middle, where a circle is narrower
        const valueRoom = 2 * Math.sqrt(node.radius ** 2 - 24 ** 2) - 13;
        const valueSize = Math.min(VALUE_SIZE, (VALUE_SIZE * valueRoom) / Math.max(getTextWidth(value, VALUE_SIZE, this.fontFamily), 1));
        // Symbol, name and value as one block in the middle
        const top = node.y - (value ? 30 : 22);
        return (
            <>
                <image
                    href={tintIcon(icon, fallback, color)}
                    x={node.x - iconSize / 2}
                    y={top}
                    width={iconSize}
                    height={iconSize}
                />
                <text
                    x={node.x}
                    y={top + iconSize + 15}
                    fontSize={NAME_SIZE}
                    fill={look.secondary}
                    textAnchor="middle"
                >
                    {fitText(name, NAME_SIZE, room, this.fontFamily)}
                </text>
                {value ? (
                    <text
                        x={node.x}
                        y={top + iconSize + 36}
                        fontSize={valueSize}
                        fontWeight={500}
                        fill={look.text}
                        textAnchor="middle"
                    >
                        {value}
                    </text>
                ) : null}
            </>
        );
    }

    /**
     * Draw all connections with their numbers
     *
     * @param layout - where everything is
     * @param balance - what flows
     * @param look - the colors
     */
    private renderWays(layout: FlowLayout, balance: Balance, look: Look): React.JSX.Element[] {
        const { flows, solar } = balance;
        const largest = Math.max(solar || 0, flows.home, flows.gridImport, flows.gridExport) || 1;
        const threshold = this.getThreshold();
        const moving = this.isPower() && !this.state.rxData.noAnimation;
        const result: React.JSX.Element[] = [];

        // What rests is drawn first, so that it never lies on something that flows
        const ways = layout.ways
            .map(way => ({ way, value: flows[way.name], active: flows[way.name] >= threshold }))
            .sort((a, b) => Number(a.active) - Number(b.active) || a.value - b.value);

        for (const { way, value, active } of ways) {
            if (!active) {
                // The way between battery and grid is only used by a few houses, it would look like a defect
                if (way.name === 'gridToBattery' || way.name === 'batteryToGrid') {
                    continue;
                }
                result.push(
                    <path
                        key={way.name}
                        d={cutWay(way, 0, 0).path}
                        stroke={look.idle}
                        strokeWidth={1.5}
                    />,
                );
                continue;
            }

            // On a phone there is hardly room for the number. Its unit is the same as in the circles, apart from
            // W and kW, which can stand side by side
            const full = this.format(value);
            const text = layout.narrow && !this.isPower() ? full.replace(/\u00A0.*$/, '') : full;
            const size = layout.narrow ? NAME_SIZE - 1 : NAME_SIZE;
            const cut = cutWay(way, getTextWidth(text, size, this.fontFamily) + (layout.narrow ? 8 : 14), 22);
            const color = this.getWayColor(way.name);
            const width = Math.round((2 + 12 * Math.min(value / largest, 1)) * 10) / 10;
            const duration = Math.round((cut.length / DOT_SPEED) * 10) / 10;
            // A dot disappears behind the number
            const radius = 5 / cut.length;
            const [from, to] = [cut.gap[0] - radius, cut.gap[1] + radius].map(
                share => Math.round(Math.min(share, 1) * 1000) / 1000,
            );
            const hides = from > 0 && from < to && to < 1;

            result.push(
                <g key={way.name}>
                    {cut.paths.map((d, i) => (
                        <path
                            key={i}
                            d={d}
                            stroke={color}
                            strokeWidth={width}
                            strokeLinejoin="round"
                        />
                    ))}
                    {moving
                        ? [0, 0.5].map(offset => (
                              <circle
                                  key={offset}
                                  r={4.5}
                                  fill="#fff"
                                  stroke={color}
                                  strokeWidth={2}
                              >
                                  <animateMotion
                                      dur={`${duration}s`}
                                      begin={`${-offset * duration}s`}
                                      repeatCount="indefinite"
                                      path={cut.path}
                                  />
                                  {hides ? (
                                      <animate
                                          attributeName="opacity"
                                          calcMode="discrete"
                                          dur={`${duration}s`}
                                          begin={`${-offset * duration}s`}
                                          repeatCount="indefinite"
                                          values="1;0;1"
                                          keyTimes={`0;${from};${to}`}
                                      />
                                  ) : null}
                              </circle>
                          ))
                        : null}
                    <text
                        x={way.label.x}
                        y={way.label.y + 4.5}
                        fontSize={size}
                        fontWeight={500}
                        fill={look.text}
                        textAnchor="middle"
                    >
                        {text}
                    </text>
                </g>,
            );
        }
        return result;
    }

    /**
     * Draw the ring of the house: which share of the consumption came from where
     *
     * @param node - the circle
     * @param balance - what flows
     * @param look - the colors
     */
    private renderRing(node: FlowNode, balance: Balance, look: Look): React.JSX.Element {
        const { solarToHome, batteryToHome, gridToHome } = balance.flows;
        const threshold = this.getThreshold();
        const parts = (
            [
                ['solar', solarToHome],
                ['battery', batteryToHome],
                ['grid', gridToHome],
            ] as const
        ).filter(([, value]) => value >= threshold);
        const sum = parts.reduce((total, [, value]) => total + value, 0);
        const length = 2 * Math.PI * node.radius;
        const gap = parts.length > 1 ? 3 : 0;
        let done = 0;

        return (
            <g transform={`rotate(-90 ${node.x} ${node.y})`}>
                <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.radius}
                    stroke={parts.length ? 'none' : look.idle}
                    strokeWidth={7}
                />
                {parts.map(([name, value]) => {
                    const own = (length * value) / sum;
                    const start = done;
                    done += own;
                    return (
                        <circle
                            key={name}
                            cx={node.x}
                            cy={node.y}
                            r={node.radius}
                            stroke={this.getColor(name)}
                            strokeWidth={7}
                            strokeDasharray={`${Math.max(own - gap, 1)} ${length}`}
                            strokeDashoffset={-start}
                        />
                    );
                })}
            </g>
        );
    }

    /**
     * Draw a consumer with the line from the house
     *
     * @param tile - where it is
     * @param consumer - what it is
     * @param home - the consumption of the house
     * @param narrow - whether the tiles stand below the drawing
     * @param look - the colors
     * @param key - key for react
     */
    private renderConsumer(
        tile: FlowTile,
        consumer: Consumer,
        home: number,
        narrow: boolean,
        look: Look,
        key: number,
    ): React.JSX.Element {
        const { x, y, width, height } = tile;
        const active = (consumer.value || 0) >= this.getThreshold();
        const share = Math.min((consumer.value || 0) / (home || 1), 1);
        const iconColor = consumer.color === COLORS.consumer ? look.secondary : consumer.color;
        const value = this.format(consumer.value);

        return (
            <g key={key}>
                {tile.path ? (
                    <path
                        d={tile.path}
                        stroke={active ? consumer.color : look.idle}
                        strokeWidth={active ? 1.5 + 10 * share : 1.5}
                    />
                ) : null}
                <rect
                    x={x + 0.5}
                    y={y + 0.5}
                    width={width - 1}
                    height={height - 1}
                    rx={12}
                    fill={look.tile}
                    stroke={look.line}
                />
                {narrow ? null : (
                    <rect
                        x={x + 12}
                        y={y + 14}
                        width={30}
                        height={30}
                        rx={9}
                        fill={look.plate}
                    />
                )}
                <image
                    href={tintIcon(consumer.icon, 'consumer', iconColor)}
                    x={narrow ? x + 10 : x + 18}
                    y={narrow ? y + 11 : y + 20}
                    width={narrow ? 16 : 18}
                    height={narrow ? 16 : 18}
                />
                <text
                    x={narrow ? x + 31 : x + 52}
                    y={y + 24}
                    fontSize={NAME_SIZE}
                    fill={look.secondary}
                >
                    {fitText(consumer.name, NAME_SIZE, narrow ? width - 37 : width - 60, this.fontFamily)}
                </text>
                <text
                    x={narrow ? x + 10 : x + 52}
                    y={narrow ? y + 47 : y + 45}
                    fontSize={narrow ? 16 : VALUE_SIZE}
                    fontWeight={500}
                    fill={look.text}
                >
                    {value}
                </text>
            </g>
        );
    }

    /** Whether the widget shows what happens at the moment and not what was added up */
    private isPower(): boolean {
        return !this.isHistory() && ['W', 'kW'].includes(this.state.rxData.unit || 'W');
    }

    /** What the grid does at the moment. For a period the numbers on the lines say it all */
    private getGridText({ flows }: Balance): string {
        if (!this.isPower()) {
            return '';
        }
        const threshold = this.getThreshold();
        if (flows.gridExport >= threshold) {
            return Generic.t('grid_feeds_in');
        }
        return Generic.t(flows.gridImport >= threshold ? 'grid_delivers' : 'grid_rests');
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element | React.JSX.Element[] | null {
        super.renderWidgetBody(props);

        if (!this.refContent.current) {
            setTimeout(() => this.sizeWatcher.observe(this.refContent.current), 50);
        }

        const data = this.state.rxData;
        const balance = this.getBalance();
        const look = getLook(this.props.context.theme, this.props.context.themeType === 'dark');
        const layout = getFlowLayout(
            { ...balance.has, consumers: balance.consumers.length },
            this.state.width || 640,
            this.state.height || 340,
        );
        const { solar, grid, battery, home } = layout.nodes;
        const circles = [
            solar && {
                node: solar,
                color: this.getColor('solar'),
                icon: data.solarIcon,
                fallback: 'solar' as const,
                name: data.solarName || Generic.t('solar'),
                value: this.format(balance.solar),
            },
            grid && {
                node: grid,
                color: this.getColor('grid'),
                icon: data.gridIcon,
                fallback: 'grid' as const,
                name: data.gridName || Generic.t('grid'),
                value: this.getGridText(balance),
            },
            battery && {
                node: battery,
                color: this.getColor('battery'),
                icon: data.batteryIcon,
                fallback: 'battery' as const,
                name: data.batteryName || Generic.t('battery_node'),
                value: balance.soc === null ? '' : `${Math.round(balance.soc)}\u00A0%`,
            },
        ].filter(circle => !!circle);

        const content = (
            <div
                ref={this.refContent}
                style={{ ...styles.content, opacity: this.isOutdated() ? 0.45 : 1 }}
            >
                {this.state.width ? (
                    <svg
                        viewBox={layout.viewBox.join(' ')}
                        style={styles.svg}
                        fill="none"
                        role="img"
                        aria-label={`${Generic.t('energy_flow')}: ${[
                            ...circles.map(({ name, value }) => `${name} ${value}`),
                            `${data.homeName || Generic.t('house')} ${this.format(balance.flows.home)}`,
                        ].join(', ')}`}
                    >
                        {this.renderWays(layout, balance, look)}
                        {balance.consumers.map((consumer, i) =>
                            this.renderConsumer(
                                layout.tiles[i],
                                consumer,
                                balance.flows.home,
                                layout.narrow,
                                look,
                                i,
                            ),
                        )}
                        {circles.map(({ node, color, icon, fallback, name, value }) => (
                            <g key={fallback}>
                                <circle
                                    cx={node.x}
                                    cy={node.y}
                                    r={node.radius}
                                    stroke={color}
                                    strokeWidth={2}
                                />
                                {this.renderNodeText(node, icon, fallback, color, name, value, look)}
                            </g>
                        ))}
                        {home ? (
                            <>
                                {this.renderRing(home, balance, look)}
                                {this.renderNodeText(
                                    home,
                                    data.homeIcon,
                                    'home',
                                    look.text,
                                    data.homeName || Generic.t('house'),
                                    this.format(balance.flows.home),
                                    look,
                                )}
                            </>
                        ) : null}
                    </svg>
                ) : null}
            </div>
        );

        if (data.noCard || props.widget.usedInWidget) {
            return content;
        }

        return this.wrapContent(content, null, { textAlign: 'center' });
    }
}

export default EnergyFlow;
