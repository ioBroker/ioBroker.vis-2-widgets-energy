import type {
    RxWidgetInfoAttributesField,
    RxWidgetInfoGroup,
    SingleWidgetId,
    VisBaseWidgetState,
    VisRxData,
    VisRxWidgetProps,
    VisRxWidgetState,
    WidgetData,
} from '@iobroker/types-vis-2';

import Generic from './Generic';
import type { AggregateType } from './History';
import { TimeSelectorSubscriber } from './TimeWidget';
import { readPeriodTotal } from './Totals';
import { cleanOid, getFromToTime, toNumber, type TimeIntervalType } from './Utils';

export interface PeriodRxData extends VisRxData {
    /** `value`: the data points hold what is to be shown. `history`: they are counters, and the period is read */
    source: 'value' | 'history';
    timeWidget: SingleWidgetId;
    'start-oid': string;
    'interval-oid': string;
    aggregate: AggregateType;
    difference: boolean;
}

export interface PeriodState extends VisRxWidgetState {
    /** What was read from the history, by object ID */
    totals?: Record<string, number | null>;
    /** The period `totals` belongs to */
    totalsPeriod?: string;
}

/** How often the running period is read again */
const LIVE_UPDATE_MS = 5 * 60 * 1000;

/** A new value of a counter of the running period leads to a new read, but not more often than this */
const MIN_UPDATE_MS = 60 * 1000;

/**
 * A widget that shows either the values of its data points or what its counters added up in a period.
 *
 * The period comes from an interval selector, from two data points or from the vis-2 instance, in the same way as in
 * `Consumption`. A derived class says with `getCounters()` what is to be read and asks `readEnergy()` for the values.
 */
export default abstract class PeriodWidget<
    RxData extends PeriodRxData,
    State extends PeriodState = PeriodState,
> extends Generic<RxData, State> {
    private readonly timeSelector = new TimeSelectorSubscriber(() => this.readTotals());

    private readTimer?: ReturnType<typeof setTimeout> | null = null;

    private liveTimer?: ReturnType<typeof setInterval> | null = null;

    private lastRead = 0;

    private reading = 0;

    /** The object IDs of all configured counters */
    abstract getCounters(): string[];

    /**
     * The attribute that decides between the values and the history. To be put into the first group.
     *
     * @param def - what a new widget starts with
     */
    static getSourceField(def: 'value' | 'history' = 'value'): RxWidgetInfoAttributesField {
        return {
            name: 'source',
            label: 'cost_source',
            type: 'select',
            tooltip: 'period_source_tooltip',
            default: def,
            options: [
                { value: 'value', label: 'cost_source_value' },
                { value: 'history', label: 'cost_source_history' },
            ],
        };
    }

    /** The group of attributes with the period. To be put at the end */
    static getPeriodGroup(): RxWidgetInfoGroup {
        return {
            name: 'period',
            label: 'group_period',
            hidden: (data: WidgetData) => data.source !== 'history',
            fields: [
                {
                    name: 'timeWidget',
                    type: 'widget',
                    label: 'time_widget',
                    tooltip: 'time_widget_tooltip',
                    tpl: 'tplEnergy2IntervalSelector',
                },
                {
                    name: 'start-oid',
                    type: 'id',
                    hidden: (data: WidgetData) => !!data.timeWidget,
                    label: 'start_oid',
                    tooltip: 'start_oid_tooltip',
                },
                {
                    name: 'interval-oid',
                    type: 'id',
                    hidden: (data: WidgetData) => !data['start-oid'] || !!data.timeWidget,
                    label: 'interval_oid',
                    tooltip: 'interval_oid_tooltip',
                },
                {
                    name: 'aggregate',
                    label: 'aggregate',
                    type: 'select',
                    noTranslation: true,
                    tooltip: 'aggregate_tooltip',
                    options: ['max', 'min', 'average', 'total', 'none'],
                    default: 'max',
                },
                {
                    name: 'difference',
                    label: 'difference',
                    type: 'checkbox',
                    default: true,
                    tooltip: 'difference_tooltip',
                },
            ],
        };
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.timeSelector.connect(this.state.rxData.timeWidget);
        this.readTotals();
    }

    componentDidUpdate(
        prevProps: VisRxWidgetProps,
        prevState: Readonly<State & { rxData: RxData } & VisBaseWidgetState>,
    ): void {
        super.componentDidUpdate(prevProps, prevState);
        this.timeSelector.connect(this.state.rxData.timeWidget);

        if (
            this.props.context.timeStart !== prevProps.context.timeStart ||
            this.props.context.timeInterval !== prevProps.context.timeInterval
        ) {
            this.readTotals();
        }

        // Only the running period changes
        const live = this.isHistory() && !this.getTimeStart();
        if (live && !this.liveTimer) {
            this.liveTimer = setInterval(() => this.readTotals(), LIVE_UPDATE_MS);
        } else if (!live && this.liveTimer) {
            clearInterval(this.liveTimer);
            this.liveTimer = null;
        }
    }

    componentWillUnmount(): void {
        this.timeSelector.destroy();
        this.readTimer && clearTimeout(this.readTimer);
        this.readTimer = null;
        this.liveTimer && clearInterval(this.liveTimer);
        this.liveTimer = null;
        // An answer that is still under way belongs to nobody any more
        this.reading++;
        super.componentWillUnmount();
    }

    onRxDataChanged(prevRxData: any): void {
        super.onRxDataChanged(prevRxData);
        this.readTotals();
    }

    onStateUpdated(id: string, state: ioBroker.State): void {
        super.onStateUpdated(id, state);
        if (!this.isHistory()) {
            return;
        }
        if (id === this.state.rxData['start-oid'] || id === this.state.rxData['interval-oid']) {
            this.readTotals();
            return;
        }
        const { to } = getFromToTime(this.getTimeStart(), this.getTimeInterval());
        if (to.getTime() >= Date.now() && Date.now() - this.lastRead > MIN_UPDATE_MS) {
            this.readTotals();
        }
    }

    isHistory(): boolean {
        return this.state.rxData.source === 'history';
    }

    getTimeStart(): number {
        let result;
        if (this.state.rxData.timeWidget) {
            result = this.timeSelector.value?.start;
        } else if (cleanOid(this.state.rxData['start-oid'])) {
            result = this.state.values[`${this.state.rxData['start-oid']}.val`];
        } else {
            result = this.props.context.timeStart;
        }
        return Number(result) || 0;
    }

    getTimeInterval(): TimeIntervalType {
        let result;
        if (this.state.rxData.timeWidget) {
            result = this.timeSelector.value?.interval;
        } else if (cleanOid(this.state.rxData['start-oid']) && cleanOid(this.state.rxData['interval-oid'])) {
            result = this.state.values[`${this.state.rxData['interval-oid']}.val`];
        } else {
            result = this.props.context.timeInterval;
        }
        return (result as TimeIntervalType) || 'day';
    }

    /** Read all counters of the period, together with the changes of the next moment */
    readTotals(): void {
        if (!this.isHistory()) {
            return;
        }
        this.readTimer && clearTimeout(this.readTimer);
        this.readTimer = setTimeout(() => {
            this.readTimer = null;
            void this._readTotals();
        }, 200);
    }

    private async _readTotals(): Promise<void> {
        const reading = ++this.reading;
        this.lastRead = Date.now();

        const start = this.getTimeStart();
        const interval = this.getTimeInterval();
        const instance = this.props.context.systemConfig?.common?.defaultHistory || 'history.0';
        const ids = [...new Set(this.getCounters().filter(id => id))];

        const values = await Promise.all(
            ids.map(id =>
                readPeriodTotal({
                    socket: this.props.context.socket,
                    id,
                    instance,
                    start,
                    interval,
                    aggregate: this.state.rxData.aggregate || 'max',
                    difference: this.state.rxData.difference !== false,
                }),
            ),
        );

        // Meanwhile the period may have been changed again
        if (reading !== this.reading) {
            return;
        }
        const totals: Record<string, number | null> = {};
        ids.forEach((id, i) => (totals[id] = values[i]));
        this.setState({ totals, totalsPeriod: this.getPeriodKey() } as any);
    }

    private getPeriodKey(): string {
        const interval = this.getTimeInterval();
        return `${interval}.${getFromToTime(this.getTimeStart(), interval).from.getTime()}`;
    }

    /** Whether the shown values belong to another period than the chosen one, because the new ones are being read */
    isOutdated(): boolean {
        return this.isHistory() && this.state.totalsPeriod !== this.getPeriodKey();
    }

    /**
     * Get the number to show for a data point
     *
     * @param oid - value of an `id` attribute
     * @param factor - value of the attribute with the multiplier
     * @param live - take the value of the data point, even if the widget shows a period
     * @returns The energy of the period or the value of the data point, or null if there is none
     */
    readEnergy(oid: string | undefined, factor?: string | number, live = false): number | null {
        const id = cleanOid(oid);
        if (!id) {
            return null;
        }
        const value = this.isHistory() && !live ? this.state.totals?.[id] : toNumber(this.state.values[`${id}.val`]);
        if (value === null || value === undefined) {
            return null;
        }
        const multiplier = parseFloat(factor as string);
        return value * (Number.isFinite(multiplier) ? multiplier : 1);
    }
}
