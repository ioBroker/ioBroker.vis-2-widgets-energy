import React from 'react';

import { Button, ButtonGroup, IconButton, Tooltip } from '@mui/material';
import { NavigateBefore as NavigateBeforeIcon, NavigateNext as NavigateNextIcon } from '@mui/icons-material';
import { I18n } from '@iobroker/gui-components';
import type { RxRenderWidgetProps, RxWidgetInfo, VisRxData, VisRxWidgetState } from '@iobroker/types-vis-2';

import Generic from './Generic';
import { getLook } from './Look';
import { getFromToTime, type TimeIntervalType } from './Utils';
import type { TimeSelectorEventHandler, TimeSelectorNode } from './TimeWidget';

/** Re-exported for widget sets that imported the type from here before it moved to `TimeWidget.ts` */
export type { TimeSelectorNode as HTMLDiv } from './TimeWidget';

/** All periods, in the order they are shown */
const ALL_PERIODS: TimeIntervalType[] = ['day', 'week', 'month', 'year'];

const styles: Record<string, React.CSSProperties> = {
    nowButton: {
        marginRight: 20,
    },
    contentContainer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
    },
    content: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
    },
    periodName: {
        flexShrink: 0,
    },
    modern: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px 16px',
        width: '100%',
        fontSize: 14,
        lineHeight: '20px',
    },
    modernPeriod: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        fontSize: 15,
        fontWeight: 500,
    },
    modernName: {
        // So that the arrows stay where they are while the visitor goes from day to day
        minWidth: 140,
        textAlign: 'center',
        whiteSpace: 'nowrap',
    },
    modernArrow: {
        width: 36,
        height: 36,
        padding: 0,
        border: 0,
        borderRadius: 10,
        background: 'none',
        color: 'inherit',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
    },
    modernGroup: {
        display: 'flex',
        gap: 2,
        padding: 4,
        borderRadius: 12,
    },
    modernButton: {
        padding: '8px 14px',
        border: 0,
        borderRadius: 9,
        font: 'inherit',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
    },
};

interface IntervalSelectorRxData extends VisRxData {
    noCard: boolean;
    widgetTitle: string;
    'timeStart-oid': string;
    'timeInterval-oid': string;
    showDay: boolean;
    showWeek: boolean;
    showMonth: boolean;
    showYear: boolean;
    hideNow: boolean;
    dateFormat: 'dmy' | 'mdy' | 'iso' | 'auto' | 'long';
    look: 'classic' | 'modern';
}

export default class IntervalSelector extends Generic<IntervalSelectorRxData, VisRxWidgetState> {
    private readonly refTimeSelector: React.RefObject<TimeSelectorNode | null> = React.createRef();

    private eventHandlers: TimeSelectorEventHandler[] = [];

    private timerInform?: ReturnType<typeof setTimeout>;

    private lastEvent?: string;

    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplEnergy2IntervalSelector',
            visSet: 'vis-2-widgets-energy',
            visWidgetLabel: 'interval_selector', // Label of widget
            visHelp: 'help_interval_selector', // Description in the palette
            visName: 'Interval selector',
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
                            name: 'timeStart-oid',
                            type: 'id',
                            label: 'time_start_oid',
                            tooltip: 'time_start_oid_tooltip',
                        },
                        {
                            name: 'timeInterval-oid',
                            type: 'id',
                            label: 'time_interval_oid',
                            tooltip: 'time_interval_oid_tooltip',
                        },
                    ],
                },
                {
                    name: 'appearance',
                    label: 'group_appearance',
                    fields: [
                        {
                            name: 'look',
                            type: 'select',
                            label: 'selector_look',
                            tooltip: 'selector_look_tooltip',
                            default: 'classic',
                            options: [
                                { value: 'classic', label: 'look_classic' },
                                { value: 'modern', label: 'look_modern' },
                            ],
                        },
                        {
                            name: 'showDay',
                            type: 'checkbox',
                            label: 'show_day',
                            default: true,
                            tooltip: 'show_period_tooltip',
                        },
                        {
                            name: 'showWeek',
                            type: 'checkbox',
                            label: 'show_week',
                            default: true,
                            tooltip: 'show_period_tooltip',
                        },
                        {
                            name: 'showMonth',
                            type: 'checkbox',
                            label: 'show_month',
                            default: true,
                            tooltip: 'show_period_tooltip',
                        },
                        {
                            name: 'showYear',
                            type: 'checkbox',
                            label: 'show_year',
                            default: true,
                            tooltip: 'show_period_tooltip',
                        },
                        {
                            name: 'hideNow',
                            type: 'checkbox',
                            label: 'hide_now_button',
                            tooltip: 'hide_now_button_tooltip',
                        },
                        {
                            name: 'dateFormat',
                            type: 'select',
                            label: 'date_format',
                            tooltip: 'date_format_tooltip',
                            default: 'dmy',
                            options: [
                                { value: 'dmy', label: 'date_format_dmy' },
                                { value: 'mdy', label: 'date_format_mdy' },
                                { value: 'iso', label: 'date_format_iso' },
                                { value: 'auto', label: 'date_format_auto' },
                                { value: 'long', label: 'date_format_long' },
                            ],
                        },
                    ],
                },
            ],
            visDefaultStyle: {
                width: 320,
                height: 60,
                position: 'relative',
            },
            visPrev: 'widgets/vis-2-widgets-energy/img/prev_interval_selector.png',
        };
    }

    propertiesUpdate(): void {
        const el = this.refTimeSelector.current;
        if (el && !el._addEventHandler) {
            el._addEventHandler = (cb: TimeSelectorEventHandler): void => {
                if (!this.eventHandlers.includes(cb)) {
                    this.eventHandlers.push(cb);
                    this.informSubscribers();
                }
            };
            el._removeEventHandler = (cb: TimeSelectorEventHandler): void => {
                const pos = this.eventHandlers.indexOf(cb);
                if (pos !== -1) {
                    this.eventHandlers.splice(pos, 1);
                }
            };
        }
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.propertiesUpdate();
    }

    componentWillUnmount(): void {
        this.timerInform && clearTimeout(this.timerInform);
        this.timerInform = undefined;
        this.eventHandlers.forEach(cb => cb('unmount'));
        const el = this.refTimeSelector.current;
        if (el) {
            el._addEventHandler = null;
            el._removeEventHandler = null;
        }
        super.componentWillUnmount();
    }

    onRxDataChanged(): void {
        this.propertiesUpdate();
    }

    getWidgetInfo(): RxWidgetInfo {
        return IntervalSelector.getWidgetInfo();
    }

    /** Periods the user enabled, never empty - with nothing enabled the widget would be useless */
    getPeriods(): TimeIntervalType[] {
        const enabled = ALL_PERIODS.filter(period => {
            const value = this.state.rxData[
                `show${period[0].toUpperCase()}${period.substring(1)}` as keyof IntervalSelectorRxData
            ];
            // `undefined` is a widget that was placed before these attributes existed: show everything
            return value === undefined || value === null || value === true || (value as unknown) === 'true';
        });

        return enabled.length ? enabled : ALL_PERIODS;
    }

    getTimeStart(): number {
        const value = this.state.rxData['timeStart-oid']
            ? this.state.values[`${this.state.rxData['timeStart-oid']}.val`]
            : // `timeStart` is typed as a string in vis-2, but it carries a timestamp
              (this.props.context.timeStart as unknown as number);

        return (value as number) || 0;
    }

    setTimeStart = (timeStart: number | null): void => {
        if (this.state.rxData['timeStart-oid']) {
            this.props.context.setValue(this.state.rxData['timeStart-oid'], timeStart);
        } else {
            this.props.context.setTimeStart(timeStart as unknown as string);
            this.informSubscribers(timeStart);
        }
    };

    getTimeInterval(): TimeIntervalType {
        const value = this.state.rxData['timeInterval-oid']
            ? this.state.values[`${this.state.rxData['timeInterval-oid']}.val`]
            : this.props.context.timeInterval;

        const periods = this.getPeriods();
        // A period that was switched off (or a nonsense value in the OID) must not leave the widget without a
        // highlighted button and the consumers without a usable interval
        return periods.includes(value as TimeIntervalType) ? (value as TimeIntervalType) : periods[0];
    }

    informSubscribers(start?: any, interval?: any): void {
        this.timerInform && clearTimeout(this.timerInform);
        this.timerInform = setTimeout(() => {
            const event = {
                interval: interval === null || interval === undefined ? this.getTimeInterval() : interval,
                start: start === null || start === undefined ? this.getTimeStart() : start,
            };
            const eventStr = JSON.stringify(event);

            if (eventStr !== this.lastEvent) {
                this.lastEvent = eventStr;

                this.eventHandlers.forEach(cb => {
                    try {
                        cb('update', event);
                    } catch (e) {
                        console.warn(e);
                    }
                });
            }
        }, 100);
    }

    onStateUpdated(id: string, state: ioBroker.State): void {
        if (id === this.state.rxData['timeInterval-oid']) {
            this.informSubscribers(null, state.val);
        } else if (id === this.state.rxData['timeStart-oid']) {
            this.informSubscribers(state.val);
        }
    }

    setTimeInterval = (timeInterval: string): void => {
        if (this.state.rxData['timeInterval-oid']) {
            this.props.context.setValue(this.state.rxData['timeInterval-oid'], timeInterval);
        } else {
            this.props.context.setTimeInterval(timeInterval);
            this.informSubscribers(null, timeInterval);
        }
    };

    /**
     * Name of the shown period, e.g. `24.09.2026`, `24.09 — 30.09`, `09.2026` or `2026`, or in words `Do, 24. Sept.`
     *
     * @param from - first moment of the period
     * @param to - last moment of the period
     * @returns The label shown between the two arrow buttons
     */
    renderPeriodName(from: Date, to: Date): React.ReactNode {
        const format = this.state.rxData.dateFormat || 'dmy';
        const lang = I18n.getLanguage();
        const pad = (n: number): string => n.toString().padStart(2, '0');

        // Every other year than the running one has to be named
        const isThisYear = (date: Date): boolean => date.getFullYear() === new Date().getFullYear();

        const day = (date: Date, withYear: boolean): string => {
            if (format === 'long') {
                return date.toLocaleDateString(lang, {
                    day: 'numeric',
                    month: 'short',
                    ...(withYear ? { weekday: 'short' } : {}),
                    ...(isThisYear(date) ? {} : { year: 'numeric' }),
                });
            }
            if (format === 'iso') {
                return withYear
                    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
                    : `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
            }
            if (format === 'mdy') {
                return withYear
                    ? `${pad(date.getMonth() + 1)}/${pad(date.getDate())}/${date.getFullYear()}`
                    : `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
            }
            if (format === 'auto') {
                return date.toLocaleDateString(lang, {
                    day: '2-digit',
                    month: '2-digit',
                    ...(withYear ? { year: 'numeric' } : {}),
                });
            }
            return withYear
                ? `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`
                : `${pad(date.getDate())}.${pad(date.getMonth() + 1)}`;
        };

        switch (this.getTimeInterval()) {
            case 'day':
                return day(from, true);
            case 'week':
                if (format === 'long') {
                    const first = from.toLocaleDateString(lang, { day: 'numeric', month: 'short' });
                    // The year is said once, unless the week lies in two of them
                    return `${from.getFullYear() === to.getFullYear() ? first : day(from, false)} ${Generic.t('date_to')} ${day(to, false)}`;
                }
                return (
                    <>
                        {day(from, false)} &mdash; {day(to, false)}
                    </>
                );
            case 'month':
                if (format === 'auto' || format === 'long') {
                    return from.toLocaleDateString(lang, { month: 'long', year: 'numeric' });
                }
                if (format === 'iso') {
                    return `${from.getFullYear()}-${pad(from.getMonth() + 1)}`;
                }
                return `${pad(from.getMonth() + 1)}.${from.getFullYear()}`;
            case 'year':
                return `${from.getFullYear()}`;
            default:
                return '';
        }
    }

    /**
     * Move the shown period one step back or forward
     *
     * @param from - first moment of the currently shown period
     * @param direction - -1 for the previous period, 1 for the next one
     */
    shiftPeriod(from: Date, direction: -1 | 1): void {
        const interval = this.getTimeInterval();
        const newStart = new Date(from);

        if (interval === 'day') {
            newStart.setDate(newStart.getDate() + direction);
        } else if (interval === 'week') {
            newStart.setDate(newStart.getDate() + 7 * direction);
        } else if (interval === 'month') {
            newStart.setMonth(newStart.getMonth() + direction);
        } else if (interval === 'year') {
            newStart.setFullYear(newStart.getFullYear() + direction);
        }

        if (direction === 1) {
            // Never step past the running period: `null` means "now" and re-enables the live update
            const reached =
                getFromToTime(newStart, interval).from.getTime() >= getFromToTime(null, interval).from.getTime();
            this.setTimeStart(reached ? null : newStart.getTime());
        } else {
            this.setTimeStart(newStart.getTime());
        }
    }

    /**
     * Show another period and go back to the running one
     *
     * @param period - the period
     */
    private selectPeriod(period: TimeIntervalType): void {
        if (period !== this.getTimeInterval()) {
            this.setTimeInterval(period);
            this.setTimeStart(0);
        }
    }

    /**
     * The buttons in the colors of the theme, without a background of their own
     *
     * @param from - first moment of the shown period
     * @param to - last moment of the shown period
     */
    private renderModern(from: Date, to: Date): React.JSX.Element {
        const look = getLook(this.props.context.theme, this.props.context.themeType === 'dark');
        const periods = this.getPeriods();
        const current = this.getTimeInterval();
        const isNow = !this.getTimeStart();

        return (
            <div style={{ ...styles.modern, color: look.text }}>
                <div style={styles.modernPeriod}>
                    <button
                        type="button"
                        style={styles.modernArrow}
                        title={Generic.t('previous_period')}
                        aria-label={Generic.t('previous_period')}
                        onClick={() => this.shiftPeriod(from, -1)}
                    >
                        <NavigateBeforeIcon />
                    </button>
                    <span
                        style={styles.modernName}
                        aria-live="polite"
                    >
                        {this.renderPeriodName(from, to)}
                    </span>
                    <button
                        type="button"
                        style={{ ...styles.modernArrow, ...(isNow ? { opacity: 0.3, cursor: 'default' } : undefined) }}
                        title={Generic.t('next_period')}
                        aria-label={Generic.t('next_period')}
                        disabled={isNow}
                        onClick={() => this.shiftPeriod(from, 1)}
                    >
                        <NavigateNextIcon />
                    </button>
                    {this.state.rxData.hideNow || isNow ? null : (
                        <button
                            type="button"
                            style={{ ...styles.modernButton, background: look.plate, color: look.text }}
                            onClick={() => this.setTimeStart(0)}
                        >
                            {Generic.t('now')}
                        </button>
                    )}
                </div>
                {periods.length > 1 ? (
                    <div
                        style={{ ...styles.modernGroup, background: look.tile }}
                        role="group"
                    >
                        {periods.map(period => (
                            <button
                                key={period}
                                type="button"
                                aria-pressed={period === current}
                                style={{
                                    ...styles.modernButton,
                                    background: period === current ? look.idle : 'none',
                                    color: period === current ? look.text : look.secondary,
                                    fontWeight: period === current ? 500 : 400,
                                }}
                                onClick={() => this.selectPeriod(period)}
                            >
                                {Generic.t(period)}
                            </button>
                        ))}
                    </div>
                ) : null}
            </div>
        );
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element | React.JSX.Element[] | null {
        super.renderWidgetBody(props);

        const interval = getFromToTime(this.getTimeStart(), this.getTimeInterval());
        const periods = this.getPeriods();
        const modern = this.state.rxData.look === 'modern';

        // The element itself is the same for both looks: other widgets find the selector by it
        const content = (
            <div
                style={styles.contentContainer}
                className="time-selector"
                ref={this.refTimeSelector}
            >
                {modern ? this.renderModern(interval.from, interval.to) : this.renderClassic(interval, periods)}
            </div>
        );

        if (this.state.rxData.noCard || props.widget.usedInWidget) {
            return content;
        }

        return this.wrapContent(content, null, { textAlign: 'center', padding: 0, height: '100%' });
    }

    /**
     * The buttons as they have always been
     *
     * @param interval - first and last moment of the shown period
     * @param interval.from - first moment
     * @param interval.to - last moment
     * @param periods - the periods to choose from
     */
    private renderClassic(interval: { from: Date; to: Date }, periods: TimeIntervalType[]): React.JSX.Element {
        return (
            <div style={styles.content}>
                <span style={styles.periodName}>{this.renderPeriodName(interval.from, interval.to)}</span>
                <Tooltip title={Generic.t('previous_period')}>
                    <IconButton onClick={() => this.shiftPeriod(interval.from, -1)}>
                        <NavigateBeforeIcon />
                    </IconButton>
                </Tooltip>
                <Tooltip title={Generic.t('next_period')}>
                    <span>
                        <IconButton
                            disabled={!this.getTimeStart()}
                            onClick={() => this.shiftPeriod(interval.from, 1)}
                        >
                            <NavigateNextIcon />
                        </IconButton>
                    </span>
                </Tooltip>
                {this.state.rxData.hideNow ? null : (
                    <Button
                        variant="contained"
                        color="grey"
                        disabled={!this.getTimeStart()}
                        onClick={() => this.setTimeStart(0)}
                        style={styles.nowButton}
                    >
                        {Generic.t('now')}
                    </Button>
                )}
                {periods.length > 1 ? (
                    <ButtonGroup>
                        {periods.map(period => (
                            <Button
                                key={period}
                                variant="contained"
                                color={period === this.getTimeInterval() ? 'primary' : 'grey'}
                                onClick={() => this.selectPeriod(period)}
                            >
                                {Generic.t(period)}
                            </Button>
                        ))}
                    </ButtonGroup>
                ) : null}
            </div>
        );
    }
}
