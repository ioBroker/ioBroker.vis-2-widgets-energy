import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, WidgetData } from '@iobroker/types-vis-2';

import PeriodWidget, { type PeriodRxData } from './PeriodWidget';
import { formatValue } from './Format';
import Generic from './Generic';
import { tintIcon } from './Icons';
import { COLORS, getLook } from './Look';
import { cleanOid } from './Utils';

interface ValueTileRxData extends PeriodRxData {
    noCard: boolean;
    title: string;
    icon: string;
    valueSize: number;
    inline: boolean;
    color: string;

    oid: string;
    minusOid: string;
    factor: number | string;
    unit: string;
    decimals: number;
    absolute: boolean;

    textBefore: string;
    oid2: string;
    factor2: number | string;
    unit2: string;
    decimals2: number;
    textAfter: string;

    showBar: boolean;
    barOid: string;
    barMin: number | string;
    barMax: number | string;
    barMaxOid: string;
    barColor: string;
}

const styles: Record<string, React.CSSProperties> = {
    tile: {
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 4,
        overflow: 'hidden',
        transition: 'opacity 0.3s',
        textAlign: 'left',
    },
    head: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        minWidth: 0,
    },
    plate: {
        width: 26,
        height: 26,
        borderRadius: 8,
        flex: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    line: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        minWidth: 0,
    },
    bar: {
        height: 4,
        borderRadius: 2,
        marginTop: 7,
        overflow: 'hidden',
    },
    barFill: {
        height: '100%',
        borderRadius: 2,
        transition: 'width 0.5s',
    },
};

/** One value with a second line under it and a bar, in the look of the other energy widgets */
class ValueTile extends PeriodWidget<ValueTileRxData> {
    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplEnergy2ValueTile',
            visSet: 'vis-2-widgets-energy',
            visWidgetLabel: 'value_tile', // Label of widget
            visHelp: 'help_value_tile', // Description in the palette
            visName: 'Value tile',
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
                        PeriodWidget.getSourceField(),
                        { name: 'title', label: 'name', tooltip: 'flow_name_tooltip' },
                        { name: 'icon', label: 'icon', type: 'icon64', tooltip: 'flow_icon_tooltip' },
                        {
                            name: 'valueSize',
                            label: 'font_size',
                            type: 'slider',
                            min: 10,
                            max: 80,
                            default: 22,
                            tooltip: 'font_size_tooltip',
                        },
                        { name: 'color', label: 'text_color', type: 'color', tooltip: 'text_color_tooltip' },
                    ],
                },
                {
                    name: 'value',
                    label: 'Value',
                    fields: [
                        {
                            name: 'oid',
                            label: 'oid',
                            type: 'id',
                            tooltip: 'energy_value_oid_tooltip',
                            onChange: async (field, data, changeData, socket) => {
                                const object = data[field.name!] ? await socket.getObject(data[field.name!]) : null;
                                const common = object?.common as ioBroker.StateCommon | undefined;
                                if (common) {
                                    data.title ||= Generic.getText(common.name);
                                    data.unit ||= common.unit || '';
                                    changeData(data);
                                }
                            },
                        },
                        { name: 'minusOid', label: 'minus_oid', type: 'id', tooltip: 'minus_oid_tooltip' },
                        { name: 'factor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                        { name: 'unit', label: 'unit', tooltip: 'flow_unit_tooltip' },
                        {
                            name: 'decimals',
                            label: 'decimals',
                            type: 'slider',
                            min: 0,
                            max: 4,
                            default: 1,
                            tooltip: 'decimals_tooltip',
                        },
                        { name: 'absolute', label: 'absolute', type: 'checkbox', tooltip: 'absolute_tooltip' },
                    ],
                },
                {
                    name: 'second',
                    label: 'group_second_line',
                    fields: [
                        { name: 'textBefore', label: 'text_before', tooltip: 'text_before_tooltip' },
                        { name: 'oid2', label: 'oid', type: 'id', tooltip: 'energy_value_oid_tooltip' },
                        {
                            name: 'factor2',
                            label: 'factor',
                            type: 'number',
                            default: 1,
                            tooltip: 'factor_tooltip',
                            hidden: (data: WidgetData) => !cleanOid(data.oid2),
                        },
                        {
                            name: 'unit2',
                            label: 'unit',
                            tooltip: 'flow_unit_tooltip',
                            hidden: (data: WidgetData) => !cleanOid(data.oid2),
                        },
                        {
                            name: 'decimals2',
                            label: 'decimals',
                            type: 'slider',
                            min: 0,
                            max: 4,
                            default: 1,
                            tooltip: 'decimals_tooltip',
                            hidden: (data: WidgetData) => !cleanOid(data.oid2),
                        },
                        {
                            name: 'textAfter',
                            label: 'text_after',
                            tooltip: 'text_after_tooltip',
                            hidden: (data: WidgetData) => !cleanOid(data.oid2),
                        },
                        { name: 'inline', label: 'tile_inline', type: 'checkbox', tooltip: 'tile_inline_tooltip' },
                    ],
                },
                {
                    name: 'progress',
                    label: 'group_progress',
                    fields: [
                        { name: 'showBar', label: 'show_bar', type: 'checkbox', tooltip: 'show_bar_tooltip' },
                        {
                            name: 'barOid',
                            label: 'bar_oid',
                            type: 'id',
                            tooltip: 'bar_oid_tooltip',
                            hidden: '!data.showBar',
                        },
                        {
                            name: 'barMin',
                            label: 'bar_min',
                            type: 'number',
                            default: 0,
                            tooltip: 'bar_min_tooltip',
                            hidden: '!data.showBar',
                        },
                        {
                            name: 'barMax',
                            label: 'bar_max',
                            type: 'number',
                            default: 100,
                            tooltip: 'bar_max_tooltip',
                            hidden: (data: WidgetData) => !data.showBar || !!cleanOid(data.barMaxOid),
                        },
                        {
                            name: 'barMaxOid',
                            label: 'bar_max_oid',
                            type: 'id',
                            tooltip: 'bar_max_oid_tooltip',
                            hidden: '!data.showBar',
                        },
                        {
                            name: 'barColor',
                            label: 'color',
                            type: 'color',
                            default: COLORS.consumer,
                            tooltip: 'flow_color_tooltip',
                            hidden: '!data.showBar',
                        },
                    ],
                },
                PeriodWidget.getPeriodGroup(),
            ],
            visDefaultStyle: {
                width: 180,
                height: 120,
                position: 'relative',
            },
            visDefaultGrid: { columns: 6, rows: 2, minColumns: 3 },
            visPrev: 'widgets/vis-2-widgets-energy/img/prev_value_tile.png',
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return ValueTile.getWidgetInfo();
    }

    getCounters(): string[] {
        const { oid, minusOid, oid2, barOid, barMaxOid } = this.state.rxData;
        return [oid, minusOid, oid2, barOid, barMaxOid].map(id => cleanOid(id));
    }

    /** The value of the tile, e.g. the costs without what was paid for the feed-in */
    private getValue(): number | null {
        const { oid, minusOid, factor } = this.state.rxData;
        const value = this.readEnergy(oid, factor);
        const minus = this.readEnergy(minusOid, factor);
        return value === null || minus === null ? value : value - minus;
    }

    /**
     * Write a value, also one that is no number at all
     *
     * @param value - the number
     * @param oid - value of the `id` attribute it comes from
     * @param unit - the unit
     * @param decimals - the decimals
     */
    private getText(value: number | null, oid: string, unit: string, decimals: number): string {
        if (value === null && !this.isHistory()) {
            const raw = this.state.values[`${cleanOid(oid)}.val`];
            if (typeof raw === 'string' && raw) {
                return raw;
            }
        }
        const shown = value !== null && this.state.rxData.absolute ? Math.abs(value) : value;
        return formatValue(shown, unit || '', decimals ?? 1);
    }

    /** How much of the bar is filled, 0..1, or null if it cannot be said */
    private getShare(): number | null {
        const data = this.state.rxData;
        const own = cleanOid(data.barOid);
        const value = own ? this.readEnergy(own) : this.getValue();
        const min = parseFloat(data.barMin as string) || 0;
        const fixed = parseFloat(data.barMax as string);
        const max = cleanOid(data.barMaxOid)
            ? this.readEnergy(data.barMaxOid)
            : Number.isFinite(fixed)
              ? fixed
              : 100;
        if (value === null || max === null || max <= min) {
            return null;
        }
        return Math.min(Math.max((value - min) / (max - min), 0), 1);
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element | React.JSX.Element[] | null {
        super.renderWidgetBody(props);

        const data = this.state.rxData;
        const look = getLook(this.props.context.theme, this.props.context.themeType === 'dark');
        const valueSize = Number(data.valueSize) || 22;
        const value = this.getText(this.getValue(), data.oid, data.unit, data.decimals);
        const second = [
            data.textBefore,
            cleanOid(data.oid2)
                ? this.getText(this.readEnergy(data.oid2, data.factor2), data.oid2, data.unit2, data.decimals2)
                : '',
            cleanOid(data.oid2) ? data.textAfter : '',
        ]
            .filter(text => text)
            .join(' ');
        const share = data.showBar ? this.getShare() : null;
        const withCard = !data.noCard && !props.widget.usedInWidget;

        return (
            <div
                style={{
                    ...styles.tile,
                    color: look.text,
                    opacity: this.isOutdated() ? 0.45 : 1,
                    ...(withCard
                        ? {
                              padding: 12,
                              borderRadius: 12,
                              background: look.tile,
                              boxShadow: `inset 0 0 0 1px ${look.line}`,
                          }
                        : undefined),
                }}
            >
                {data.title || data.icon ? (
                    <div style={styles.head}>
                        {data.icon ? (
                            <span style={{ ...styles.plate, background: look.plate }}>
                                <img
                                    src={tintIcon(data.icon, 'consumer', look.secondary)}
                                    alt=""
                                    style={{ width: 16, height: 16 }}
                                />
                            </span>
                        ) : null}
                        <span
                            style={{ ...styles.line, fontSize: 14, color: look.secondary }}
                            title={data.title}
                        >
                            {data.title}
                        </span>
                    </div>
                ) : null}
                <div>
                    <div
                        style={
                            data.inline ? { display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0 } : undefined
                        }
                    >
                        <div
                            style={{
                                ...styles.line,
                                flex: 'none',
                                fontSize: valueSize,
                                lineHeight: 1.22,
                                fontWeight: 500,
                                color: data.color || undefined,
                            }}
                        >
                            {value}
                        </div>
                        {second ? (
                            <div
                                style={{
                                    ...styles.line,
                                    fontSize: data.inline ? 14 : 13,
                                    lineHeight: 1.3,
                                    color: look.secondary,
                                }}
                                title={second}
                            >
                                {second}
                            </div>
                        ) : null}
                    </div>
                    {data.showBar ? (
                        <div style={{ ...styles.bar, background: look.plate }}>
                            <div
                                style={{
                                    ...styles.barFill,
                                    width: `${(share || 0) * 100}%`,
                                    background: data.barColor || COLORS.consumer,
                                }}
                            />
                        </div>
                    ) : null}
                </div>
            </div>
        );
    }
}

export default ValueTile;
