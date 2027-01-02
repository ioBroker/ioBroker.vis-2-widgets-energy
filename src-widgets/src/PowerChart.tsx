import React from 'react';

import ReactEchartsCore from 'echarts-for-react';

import type {
    RxRenderWidgetProps,
    RxWidgetInfo,
    SingleWidgetId,
    VisRxData,
    VisRxWidgetState,
    WidgetData,
} from '@iobroker/types-vis-2';

import Generic from './Generic';
import { formatValue } from './Format';
import { getHistory } from './History';
import { COLORS, getLook, type Look } from './Look';
import { SizeWatcher } from './SizeWatcher';
import { TimeSelectorSubscriber } from './TimeWidget';
import { inTurn } from './Totals';
import {
    cleanOid,
    formatAxisNumber,
    formatIntervalLabel,
    getFromToTime,
    toNumber,
    type TimeIntervalType,
} from './Utils';

interface PowerChartRxData extends VisRxData {
    noCard: boolean;
    widgetTitle: string;
    seriesCount: number;
    range: 'today' | 'hours' | 'period';
    hours: number | string;
    unit: string;
    decimals: number;
    showLegend: boolean;
    timeWidget: SingleWidgetId;
    [key: `oid${number}`]: string;
    [key: `name${number}`]: string;
    [key: `color${number}`]: string;
    [key: `factor${number}`]: number | string;
    [key: `area${number}`]: boolean;
}

type Point = [ts: number, value: number];

interface PowerChartState extends VisRxWidgetState {
    /** What was read, one list per line */
    points?: Point[][];
    /** The period the points belong to */
    shown?: Range;
    chartHeight?: number;
    hidden?: Record<number, boolean>;
}

interface Range {
    from: number;
    to: number;
    interval: TimeIntervalType | 'hours';
}

interface Line {
    index: number;
    oid: string;
    name: string;
    color: string;
    factor: number;
    area: boolean;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How often a period that is still running is read again */
const LIVE_UPDATE_MS = 5 * MINUTE;

/** Colors for lines without one of their own */
const LINE_COLORS = [COLORS.solar, COLORS.highlight, COLORS.battery, COLORS.grid, '#8b6cf0', '#e0557b'];

const styles: Record<string, React.CSSProperties> = {
    content: {
        width: '100%',
        height: '100%',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
    },
    chart: {
        flex: 1,
        minHeight: 0,
        width: '100%',
        overflow: 'hidden',
    },
    legend: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 18px',
        flex: 'none',
        paddingTop: 6,
        fontSize: 13,
    },
    legendItem: {
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        padding: 0,
        border: 0,
        background: 'none',
        font: 'inherit',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
    },
    mark: {
        width: 10,
        height: 10,
        borderRadius: 3,
        flex: 'none',
    },
};

/**
 * Get the length of one step of a chart.
 *
 * @param range - the shown period
 * @returns Milliseconds: fine enough for the shape of a day, and a few hundred points at most for everything else
 */
function getStep(range: Range): number {
    const length = range.to - range.from;
    return [5 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, 3 * HOUR, 12 * HOUR].find(step => length / step <= 400) || 24 * HOUR;
}

/** The power of several devices over the day, in one chart */
class PowerChart extends Generic<PowerChartRxData, PowerChartState> {
    private readonly refContent: React.RefObject<HTMLDivElement | null> = React.createRef();

    private readonly sizeWatcher = new SizeWatcher((_width, height) => {
        if (height && height !== this.state.chartHeight) {
            this.setState({ chartHeight: height });
        }
    });

    private readonly timeSelector = new TimeSelectorSubscriber(() => this.readPoints());

    private readTimer?: ReturnType<typeof setTimeout> | null = null;

    private liveTimer?: ReturnType<typeof setInterval> | null = null;

    private reading = 0;

    /** The option is only built anew if something changed: every new one closes an open tooltip */
    private option?: { key: string; points?: Point[][]; value: Record<string, any> };

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplEnergy2PowerChart',
            visSet: 'vis-2-widgets-energy',
            visWidgetLabel: 'power_chart', // Label of widget
            visHelp: 'help_power_chart', // Description in the palette
            visName: 'Power chart',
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
                        {
                            name: 'range',
                            label: 'chart_range',
                            type: 'select',
                            default: 'today',
                            tooltip: 'chart_range_tooltip',
                            options: [
                                { value: 'today', label: 'range_today' },
                                { value: 'hours', label: 'range_hours' },
                                { value: 'period', label: 'range_period' },
                            ],
                        },
                        {
                            name: 'hours',
                            label: 'hours',
                            type: 'number',
                            min: 1,
                            max: 168,
                            default: 24,
                            tooltip: 'chart_hours_tooltip',
                            hidden: (data: WidgetData) => data.range !== 'hours',
                        },
                        {
                            name: 'timeWidget',
                            type: 'widget',
                            label: 'time_widget',
                            tooltip: 'time_widget_tooltip',
                            tpl: 'tplEnergy2IntervalSelector',
                            hidden: (data: WidgetData) => data.range !== 'period',
                        },
                        { name: 'unit', label: 'unit', default: 'W', tooltip: 'flow_unit_tooltip' },
                        {
                            name: 'decimals',
                            label: 'decimals',
                            type: 'slider',
                            min: 0,
                            max: 4,
                            default: 1,
                            tooltip: 'decimals_tooltip',
                        },
                        {
                            name: 'showLegend',
                            label: 'legend',
                            type: 'checkbox',
                            default: true,
                            tooltip: 'power_legend_tooltip',
                        },
                        {
                            name: 'seriesCount',
                            label: 'lines_count',
                            type: 'number',
                            min: 1,
                            max: 12,
                            default: 2,
                            tooltip: 'lines_count_tooltip',
                        },
                    ],
                },
                {
                    name: 'line',
                    label: 'group_line',
                    indexFrom: 1,
                    indexTo: 'seriesCount',
                    fields: [
                        {
                            name: 'oid',
                            label: 'oid',
                            type: 'id',
                            tooltip: 'power_oid_tooltip',
                            onChange: async (field, data, changeData, socket) => {
                                const object = data[field.name!] ? await socket.getObject(data[field.name!]) : null;
                                if (object?.common && !data[`name${field.index}`]) {
                                    data[`name${field.index}`] = Generic.getText(object.common.name);
                                    changeData(data);
                                }
                            },
                        },
                        { name: 'name', label: 'name', tooltip: 'flow_name_tooltip' },
                        { name: 'color', label: 'color', type: 'color', tooltip: 'flow_color_tooltip' },
                        { name: 'factor', label: 'factor', type: 'number', default: 1, tooltip: 'power_factor_tooltip' },
                        { name: 'area', label: 'line_area', type: 'checkbox', tooltip: 'line_area_tooltip' },
                    ],
                },
            ],
            visDefaultStyle: {
                width: 640,
                height: 300,
                position: 'relative',
            },
            visDefaultGrid: { columns: 'full', rows: 5 },
            visPrev: 'widgets/vis-2-widgets-energy/img/prev_power_chart.png',
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return PowerChart.getWidgetInfo();
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.sizeWatcher.observe(this.refContent.current);
        this.connectSelector();
        this.readPoints();
        this.liveTimer = setInterval(() => {
            if (this.getRange().to > Date.now() - LIVE_UPDATE_MS) {
                this.readPoints();
            }
        }, LIVE_UPDATE_MS);
    }

    componentDidUpdate(prevProps: any, prevState: any): void {
        super.componentDidUpdate(prevProps, prevState);
        this.sizeWatcher.observe(this.refContent.current);
        this.connectSelector();
        if (
            this.state.rxData.range === 'period' &&
            (this.props.context.timeStart !== prevProps.context.timeStart ||
                this.props.context.timeInterval !== prevProps.context.timeInterval)
        ) {
            this.readPoints();
        }
    }

    componentWillUnmount(): void {
        this.timeSelector.destroy();
        this.sizeWatcher.disconnect();
        this.readTimer && clearTimeout(this.readTimer);
        this.readTimer = null;
        this.liveTimer && clearInterval(this.liveTimer);
        this.liveTimer = null;
        this.reading++;
        super.componentWillUnmount();
    }

    onRxDataChanged(prevRxData: any): void {
        super.onRxDataChanged(prevRxData);
        this.readPoints();
    }

    private connectSelector(): void {
        const { range, timeWidget } = this.state.rxData;
        this.timeSelector.connect(range === 'period' ? timeWidget : '');
    }

    private getRange(): Range {
        const { range, hours, timeWidget } = this.state.rxData;
        if (range === 'hours') {
            const to = Date.now();
            return { from: to - (parseFloat(hours as string) || 24) * HOUR, to, interval: 'hours' };
        }
        let start = 0;
        let interval: TimeIntervalType = 'day';
        if (range === 'period') {
            const context = this.props.context;
            start = Number(timeWidget ? this.timeSelector.value?.start : context.timeStart) || 0;
            interval =
                ((timeWidget ? this.timeSelector.value?.interval : context.timeInterval) as TimeIntervalType) || 'day';
        }
        const { from, to } = getFromToTime(start, interval);
        return { from: from.getTime(), to: to.getTime() + 1, interval };
    }

    private getLines(): Line[] {
        const data = this.state.rxData;
        const lines: Line[] = [];
        for (let i = 1; i <= (data.seriesCount || 0); i++) {
            const oid = cleanOid(data[`oid${i}`]);
            if (oid) {
                const factor = parseFloat(data[`factor${i}`] as string);
                lines.push({
                    index: i,
                    oid,
                    name: data[`name${i}`] || oid.split('.').pop() || `#${i}`,
                    color: data[`color${i}`] || LINE_COLORS[(i - 1) % LINE_COLORS.length],
                    factor: Number.isFinite(factor) ? factor : 1,
                    area: !!data[`area${i}`],
                });
            }
        }
        return lines;
    }

    readPoints(): void {
        this.readTimer && clearTimeout(this.readTimer);
        this.readTimer = setTimeout(() => {
            this.readTimer = null;
            void this._readPoints();
        }, 200);
    }

    private async _readPoints(): Promise<void> {
        const reading = ++this.reading;
        const range = this.getRange();
        const step = getStep(range);
        const end = Math.min(range.to, Date.now());
        const count = Math.max(Math.ceil((end - range.from) / step), 1);
        const instance = this.props.context.systemConfig?.common?.defaultHistory || 'history.0';

        const points = await Promise.all(
            this.getLines().map(async ({ oid, factor }): Promise<Point[]> => {
                if (range.from >= end) {
                    return [];
                }
                const values = await inTurn(() =>
                    getHistory(this.props.context.socket, oid, {
                        instance,
                        start: range.from,
                        end: range.from + count * step,
                        count,
                        from: false,
                        ack: false,
                        q: false,
                        aggregate: 'average',
                    }),
                );
                return (values as unknown as Array<{ ts: number; val: unknown }>)
                    .filter(item => item && typeof item.ts === 'number' && item.ts >= range.from && item.ts <= end)
                    .map((item): [number, number | null] => [item.ts, toNumber(item.val)])
                    .filter((item): item is Point => item[1] !== null)
                    .map(([ts, value]): Point => [ts, value * factor])
                    .sort((a, b) => a[0] - b[0]);
            }),
        );

        if (reading === this.reading) {
            this.setState({ points, shown: range });
        }
    }

    /** The value of this moment, or null if the chart shows a period in the past */
    private getCurrent(line: Line): number | null {
        const shown = this.state.shown;
        if (!shown || shown.to <= Date.now() - LIVE_UPDATE_MS) {
            return null;
        }
        const value = toNumber(this.state.values[`${line.oid}.val`]);
        return value === null ? null : value * line.factor;
    }

    private format(value: number | null): string {
        return formatValue(value, this.state.rxData.unit || 'W', this.state.rxData.decimals ?? 1);
    }

    private formatTime(ts: number, { interval }: Range): string {
        const date = new Date(ts);
        const time = date.toLocaleTimeString(this.props.context.lang, { hour: '2-digit', minute: '2-digit' });
        if (interval === 'day' || interval === 'hours') {
            return time;
        }
        return `${date.toLocaleDateString(this.props.context.lang, { weekday: 'short', day: 'numeric', month: 'numeric' })} ${time}`;
    }

    private getOption(lines: Line[], range: Range, look: Look): Record<string, any> {
        const { points } = this.state;
        const hidden = this.state.hidden || {};
        const dark = this.props.context.themeType === 'dark';
        // The values of this moment go along once a minute, more often nobody would see it
        const minute = Math.floor(Date.now() / MINUTE);
        const key = JSON.stringify([lines, range, hidden, look, this.props.context.lang, minute, this.state.rxData.unit]);
        if (this.option && this.option.key === key && this.option.points === points) {
            return this.option.value;
        }

        const now = Date.now();
        const series = lines.map((line, i) => {
            const data = [...(points?.[i] || [])];
            const current = this.getCurrent(line);
            if (current !== null && data.length && now <= range.to && now > data[data.length - 1][0]) {
                data.push([now, current]);
            }
            return { line, data: hidden[line.index] ? [] : data };
        });

        const unit = this.state.rxData.unit || 'W';
        const largest = Math.max(...series.flatMap(({ data }) => data.map(([, value]) => Math.abs(value))), 0);
        // The axis has one unit for all its numbers, see `formatValue()` for the single ones
        const scale = largest >= 1000 && ['W', 'Wh', 'VA', 'VAh'].includes(unit) ? 1000 : 1;

        const value = {
            backgroundColor: 'transparent',
            animation: false,
            // Without values the axis has no numbers that would keep the first time of the day off the edge
            grid: { containLabel: true, left: largest ? 2 : 24, right: 22, top: 30, bottom: 2 },
            tooltip: {
                trigger: 'axis',
                backgroundColor: dark ? '#1b2536' : '#fff',
                borderColor: look.line,
                textStyle: { color: look.text, fontSize: 13, fontWeight: 400 },
                axisPointer: { type: 'line', lineStyle: { color: look.secondary, type: 'solid' } },
                formatter: (params: { seriesIndex: number; value: Point }[]): string => {
                    if (!params.length) {
                        return '';
                    }
                    const rows = params.map(({ seriesIndex, value: [, number] }) => {
                        const { name, color } = lines[seriesIndex];
                        // The name comes from the user and is put into HTML
                        const safe = name.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
                        return `<div style="display:flex;align-items:center;gap:7px;line-height:22px"><i style="width:10px;height:10px;border-radius:3px;background:${color}"></i><span style="flex:1;padding-right:18px;color:${look.secondary}">${safe}</span><b style="font-weight:500">${this.format(number)}</b></div>`;
                    });
                    return `<div style="color:${look.secondary};padding-bottom:2px">${this.formatTime(params[0].value[0], range)}</div>${rows.join('')}`;
                },
            },
            xAxis: {
                type: 'time',
                min: range.from,
                max: range.to,
                splitLine: { show: false },
                axisTick: { show: false },
                axisLine: { onZero: false, lineStyle: { color: look.line } },
                axisLabel: {
                    color: look.secondary,
                    hideOverlap: true,
                    formatter: (ts: number) => {
                        if (range.interval === 'day' && ts === range.to) {
                            return '24:00';
                        }
                        return formatIntervalLabel(
                            ts,
                            range.interval === 'hours' ? 'day' : range.interval,
                            this.props.context.lang,
                        );
                    },
                },
            },
            yAxis: {
                type: 'value',
                name: scale === 1 ? unit : `k${unit}`,
                nameTextStyle: { color: look.secondary, align: 'right' },
                axisLabel: { color: look.secondary, formatter: (number: number) => formatAxisNumber(number / scale) },
                splitLine: { lineStyle: { color: look.line } },
            },
            series: series.map(({ line, data }) => ({
                type: 'line',
                name: line.name,
                data,
                showSymbol: false,
                symbolSize: 9,
                lineStyle: { width: 2, color: line.color },
                itemStyle: { color: line.color },
                areaStyle: line.area ? { color: line.color, opacity: 0.16 } : undefined,
                emphasis: { disabled: true },
                // A device that is off writes no values, its line goes on all the same
                connectNulls: true,
            })),
        };
        this.option = { key, points, value };
        return value;
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element | React.JSX.Element[] | null {
        super.renderWidgetBody(props);

        if (!this.refContent.current) {
            setTimeout(() => this.sizeWatcher.observe(this.refContent.current), 50);
        }

        const look = getLook(this.props.context.theme, this.props.context.themeType === 'dark');
        const lines = this.getLines();
        const range = this.state.shown || this.getRange();
        const size = this.state.chartHeight;
        const hidden = this.state.hidden || {};

        const content = (
            <div style={styles.content}>
                <div
                    ref={this.refContent}
                    style={styles.chart}
                >
                    {size ? (
                        <ReactEchartsCore
                            option={this.getOption(lines, range, look)}
                            notMerge
                            theme={this.props.context.themeType === 'dark' ? 'dark' : ''}
                            style={{ height: `${size}px`, width: '100%' }}
                            opts={{ renderer: 'svg' }}
                        />
                    ) : null}
                </div>
                {this.state.rxData.showLegend !== false ? (
                    <div style={styles.legend}>
                        {lines.map(line => {
                            const current = this.getCurrent(line);
                            return (
                                <button
                                    key={line.index}
                                    type="button"
                                    aria-pressed={!hidden[line.index]}
                                    onClick={() =>
                                        this.setState({ hidden: { ...hidden, [line.index]: !hidden[line.index] } })
                                    }
                                    style={{
                                        ...styles.legendItem,
                                        color: look.secondary,
                                        opacity: hidden[line.index] ? 0.4 : 1,
                                    }}
                                >
                                    <i style={{ ...styles.mark, background: line.color }} />
                                    {line.name}
                                    {current === null ? null : (
                                        <b style={{ color: look.text, fontWeight: 500 }}>{this.format(current)}</b>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                ) : null}
            </div>
        );

        if (this.state.rxData.noCard || props.widget.usedInWidget) {
            return content;
        }

        return this.wrapContent(content, null, { textAlign: 'center' });
    }
}

export default PowerChart;
