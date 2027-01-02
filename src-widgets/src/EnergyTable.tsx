import React from 'react';

import type { RxRenderWidgetProps, RxWidgetInfo, WidgetData } from '@iobroker/types-vis-2';

import PeriodWidget, { type PeriodRxData } from './PeriodWidget';
import { formatValue } from './Format';
import Generic from './Generic';
import { getLook } from './Look';
import { cleanOid } from './Utils';

interface EnergyTableRxData extends PeriodRxData {
    noCard: boolean;
    widgetTitle: string;
    rowsCount: number;
    showHeader: boolean;
    showTotal: boolean;
    totalName: string;
    currency: string;
    costDecimals: number;
    fontSize: number;
    [key: `oid${number}`]: string;
    [key: `name${number}`]: string;
    [key: `color${number}`]: string;
    [key: `unit${number}`]: string;
    [key: `decimals${number}`]: number;
    [key: `factor${number}`]: number | string;
    [key: `negative${number}`]: boolean;
    [key: `costOid${number}`]: string;
    [key: `price${number}`]: number | string;
}

interface Row {
    name: string;
    color: string;
    amount: string;
    cost: number | null;
}

const styles: Record<string, React.CSSProperties> = {
    table: {
        width: '100%',
        height: '100%',
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gridAutoRows: 'minmax(2em, 1fr)',
        overflow: 'auto',
        fontVariantNumeric: 'tabular-nums',
        transition: 'opacity 0.3s',
        // The card centers its content
        textAlign: 'left',
    },
    // The cells stand directly in the grid, so that a column is as wide as its widest number
    row: {
        display: 'contents',
    },
    cell: {
        display: 'flex',
        alignItems: 'center',
        minWidth: 0,
    },
    number: {
        justifyContent: 'flex-end',
        whiteSpace: 'nowrap',
        paddingLeft: 14,
    },
    name: {
        gap: 9,
    },
    nameText: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    mark: {
        width: 10,
        height: 10,
        borderRadius: 3,
        flex: 'none',
    },
};

/** What came from where, what it cost, and the sum of it */
class EnergyTable extends PeriodWidget<EnergyTableRxData> {
    static getWidgetInfo(): RxWidgetInfo {
        return {
            id: 'tplEnergy2EnergyTable',
            visSet: 'vis-2-widgets-energy',
            visWidgetLabel: 'energy_table', // Label of widget
            visHelp: 'help_energy_table', // Description in the palette
            visName: 'Energy table',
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
                        PeriodWidget.getSourceField(),
                        {
                            name: 'rowsCount',
                            label: 'rows_count',
                            type: 'number',
                            min: 1,
                            max: 30,
                            default: 3,
                            tooltip: 'rows_count_tooltip',
                        },
                        {
                            name: 'showHeader',
                            label: 'show_header',
                            type: 'checkbox',
                            default: true,
                            tooltip: 'show_header_tooltip',
                        },
                        {
                            name: 'showTotal',
                            label: 'show_total',
                            type: 'checkbox',
                            default: true,
                            tooltip: 'show_total_tooltip',
                        },
                        {
                            name: 'totalName',
                            label: 'total_name',
                            tooltip: 'total_name_tooltip',
                            hidden: '!data.showTotal',
                        },
                        {
                            name: 'currency',
                            label: 'currency',
                            default: '€',
                            tooltip: 'currency_tooltip',
                        },
                        {
                            name: 'costDecimals',
                            label: 'cost_decimals',
                            type: 'slider',
                            min: 0,
                            max: 4,
                            default: 2,
                            tooltip: 'cost_decimals_tooltip',
                        },
                        {
                            name: 'fontSize',
                            label: 'font_size',
                            type: 'slider',
                            min: 8,
                            max: 40,
                            default: 14,
                            tooltip: 'font_size_tooltip',
                        },
                    ],
                },
                {
                    name: 'row',
                    label: 'group_row',
                    indexFrom: 1,
                    indexTo: 'rowsCount',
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
                                    data[`name${field.index}`] ||= Generic.getText(common.name);
                                    data[`unit${field.index}`] ||= common.unit || '';
                                    changeData(data);
                                }
                            },
                        },
                        { name: 'name', label: 'name', tooltip: 'flow_name_tooltip' },
                        { name: 'color', label: 'color', type: 'color', tooltip: 'flow_color_tooltip' },
                        { name: 'unit', label: 'unit', default: 'kWh', tooltip: 'flow_unit_tooltip' },
                        {
                            name: 'decimals',
                            label: 'decimals',
                            type: 'slider',
                            min: 0,
                            max: 4,
                            default: 1,
                            tooltip: 'decimals_tooltip',
                        },
                        { name: 'factor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                        {
                            name: 'negative',
                            label: 'table_negative',
                            type: 'checkbox',
                            tooltip: 'table_negative_tooltip',
                        },
                        { name: 'costOid', label: 'cost_oid', type: 'id', tooltip: 'cost_oid_tooltip' },
                        {
                            name: 'price',
                            label: 'price',
                            type: 'number',
                            tooltip: 'table_price_tooltip',
                            hidden: (data: WidgetData, index: number) => !!cleanOid(data[`costOid${index}`]),
                        },
                    ],
                },
                PeriodWidget.getPeriodGroup(),
            ],
            visDefaultStyle: {
                width: 320,
                height: 220,
                position: 'relative',
            },
            visDefaultGrid: { columns: 'full', rows: 4 },
            visPrev: 'widgets/vis-2-widgets-energy/img/prev_energy_table.png',
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return EnergyTable.getWidgetInfo();
    }

    getCounters(): string[] {
        const ids: string[] = [];
        for (let i = 1; i <= (this.state.rxData.rowsCount || 0); i++) {
            ids.push(cleanOid(this.state.rxData[`oid${i}`]), cleanOid(this.state.rxData[`costOid${i}`]));
        }
        return ids;
    }

    getRows(): Row[] {
        const data = this.state.rxData;
        const rows: Row[] = [];
        for (let i = 1; i <= (data.rowsCount || 0); i++) {
            const sign = data[`negative${i}`] ? -1 : 1;
            const amount = this.readEnergy(data[`oid${i}`], data[`factor${i}`]);
            const price = parseFloat(data[`price${i}`] as string);

            let cost = this.readEnergy(data[`costOid${i}`]);
            if (cost === null && !cleanOid(data[`costOid${i}`]) && Number.isFinite(price) && amount !== null) {
                cost = amount * price;
            }

            rows.push({
                name: data[`name${i}`] || cleanOid(data[`oid${i}`]).split('.').pop() || `#${i}`,
                color: data[`color${i}`] || '',
                amount: formatValue(
                    amount === null ? null : amount * sign,
                    data[`unit${i}`] || '',
                    data[`decimals${i}`] ?? 1,
                ),
                cost: cost === null ? null : cost * sign,
            });
        }
        return rows;
    }

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element | React.JSX.Element[] | null {
        super.renderWidgetBody(props);

        const data = this.state.rxData;
        const look = getLook(this.props.context.theme, this.props.context.themeType === 'dark');
        const rows = this.getRows();
        const currency = data.currency || '€';
        const costDecimals = data.costDecimals ?? 2;
        const hasColors = rows.some(row => row.color);

        // The column is also there while the costs are still being read, otherwise the table would jump
        let withCosts = false;
        for (let i = 1; i <= (data.rowsCount || 0); i++) {
            withCosts ||= !!cleanOid(data[`costOid${i}`]) || Number.isFinite(parseFloat(data[`price${i}`] as string));
        }
        const costs = rows.filter(row => row.cost !== null);
        const total = costs.length ? costs.reduce((sum, row) => sum + (row.cost || 0), 0) : null;
        const withTotal = withCosts && data.showTotal !== false;

        const line: React.CSSProperties = { borderBottom: `1px solid ${look.line}` };
        const header: React.CSSProperties = { ...styles.cell, ...line, color: look.secondary, fontSize: '0.93em' };

        const content = (
            <div
                role="table"
                style={{
                    ...styles.table,
                    gridTemplateColumns: withCosts ? 'minmax(0, 1fr) auto auto' : 'minmax(0, 1fr) auto',
                    fontSize: Number(data.fontSize) || 14,
                    color: look.text,
                    opacity: this.isOutdated() ? 0.45 : 1,
                }}
            >
                {data.showHeader !== false ? (
                    <div
                        role="row"
                        style={styles.row}
                    >
                        <span
                            role="columnheader"
                            style={header}
                        >
                            {Generic.t('table_source')}
                        </span>
                        <span
                            role="columnheader"
                            style={{ ...header, ...styles.number }}
                        >
                            {Generic.t('table_amount')}
                        </span>
                        {withCosts ? (
                            <span
                                role="columnheader"
                                style={{ ...header, ...styles.number }}
                            >
                                {Generic.t('costs')}
                            </span>
                        ) : null}
                    </div>
                ) : null}
                {rows.map((item, i) => {
                    const cell = { ...styles.cell, ...(withTotal || i < rows.length - 1 ? line : undefined) };
                    return (
                        <div
                            key={i}
                            role="row"
                            style={styles.row}
                        >
                            <span
                                role="cell"
                                style={{ ...cell, ...styles.name, color: look.secondary }}
                            >
                                {hasColors ? (
                                    <i style={{ ...styles.mark, background: item.color || 'transparent' }} />
                                ) : null}
                                <span
                                    style={styles.nameText}
                                    title={item.name}
                                >
                                    {item.name}
                                </span>
                            </span>
                            <span
                                role="cell"
                                style={{ ...cell, ...styles.number }}
                            >
                                {item.amount}
                            </span>
                            {withCosts ? (
                                <span
                                    role="cell"
                                    style={{ ...cell, ...styles.number }}
                                >
                                    {item.cost === null ? '' : formatValue(item.cost, currency, costDecimals)}
                                </span>
                            ) : null}
                        </div>
                    );
                })}
                {withTotal ? (
                    <div
                        role="row"
                        style={styles.row}
                    >
                        <span
                            role="cell"
                            style={{ ...styles.cell, fontWeight: 500 }}
                        >
                            <span style={styles.nameText}>{data.totalName || Generic.t('table_total')}</span>
                        </span>
                        <span role="cell" />
                        <span
                            role="cell"
                            style={{ ...styles.cell, ...styles.number, fontWeight: 500 }}
                        >
                            {formatValue(total, currency, costDecimals)}
                        </span>
                    </div>
                ) : null}
            </div>
        );

        if (data.noCard || props.widget.usedInWidget) {
            return content;
        }

        return this.wrapContent(content);
    }
}

export default EnergyTable;
