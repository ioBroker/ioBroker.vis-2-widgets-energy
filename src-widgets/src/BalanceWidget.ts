import type { RxWidgetInfoGroup, WidgetData } from '@iobroker/types-vis-2';

import PeriodWidget, { type PeriodRxData, type PeriodState } from './PeriodWidget';
import { splitFlows, type EnergyFlows } from './Flows';
import { formatValue } from './Format';
import { COLORS } from './Look';
import { cleanOid } from './Utils';

export interface BalanceRxData extends PeriodRxData {
    noCard: boolean;
    widgetTitle: string;
    unit: string;
    decimals: number;
    minFlow: number | string;

    'solar-oid': string;
    solarFactor: number | string;
    solarName: string;
    solarColor: string;
    solarIcon: string;

    singleGridOid: boolean;
    'grid-oid': string;
    'gridImport-oid': string;
    'gridExport-oid': string;
    gridFactor: number | string;
    gridName: string;
    gridColor: string;
    gridIcon: string;

    singleBatteryOid: boolean;
    'battery-oid': string;
    batteryInvert: boolean;
    'batteryCharge-oid': string;
    'batteryDischarge-oid': string;
    batteryFactor: number | string;
    'soc-oid': string;
    batteryName: string;
    batteryColor: string;
    batteryIcon: string;

    'home-oid': string;
    homeFactor: number | string;
    homeName: string;
    homeIcon: string;

    consumersCount: number;
    showRest: boolean;
    restName: string;
    restIcon: string;
    [key: `oid${number}`]: string;
    [key: `name${number}`]: string;
    [key: `color${number}`]: string;
    [key: `icon${number}`]: string;
    [key: `factor${number}`]: number | string;
}

export interface Consumer {
    name: string;
    value: number | null;
    color: string;
    icon: string;
}

/** Everything the energy flow and the distribution of the energy are drawn from */
export interface Balance {
    has: { solar: boolean; grid: boolean; battery: boolean };
    /** What the roof delivered */
    solar: number | null;
    /** State of charge in percent */
    soc: number | null;
    flows: EnergyFlows;
    consumers: Consumer[];
}

/** A widget that knows the roof, the battery, the grid, the house and its consumers */
export default abstract class BalanceWidget<
    RxData extends BalanceRxData = BalanceRxData,
    State extends PeriodState = PeriodState,
> extends PeriodWidget<RxData, State> {
    /**
     * The attributes with the data points
     *
     * @param icons - whether the widget draws symbols
     */
    static getBalanceGroups(icons: boolean): RxWidgetInfoGroup[] {
        const look = (name: string, color?: string): RxWidgetInfoGroup['fields'] => [
            { name: `${name}Name`, label: 'name', tooltip: 'flow_name_tooltip' },
            ...(color
                ? [
                      {
                          name: `${name}Color`,
                          label: 'color',
                          type: 'color' as const,
                          default: color,
                          tooltip: 'flow_color_tooltip',
                      },
                  ]
                : []),
            ...(icons
                ? [{ name: `${name}Icon`, label: 'icon', type: 'icon64' as const, tooltip: 'flow_icon_tooltip' }]
                : []),
        ];
        // One data point with both directions makes no sense as a counter
        const isSingle = (data: WidgetData, field: string): boolean => data.source !== 'history' && !!data[field];

        return [
            {
                name: 'solar',
                label: 'solar',
                fields: [
                    { name: 'solar-oid', label: 'production_oid', type: 'id', tooltip: 'production_oid_tooltip' },
                    { name: 'solarFactor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                    ...look('solar', COLORS.solar),
                ],
            },
            {
                name: 'grid',
                label: 'grid',
                fields: [
                    {
                        name: 'singleGridOid',
                        label: 'single_grid_oid',
                        type: 'checkbox',
                        tooltip: 'single_grid_oid_tooltip',
                        hidden: (data: WidgetData) => data.source === 'history',
                    },
                    {
                        name: 'grid-oid',
                        label: 'grid_oid',
                        type: 'id',
                        tooltip: 'grid_oid_tooltip',
                        hidden: (data: WidgetData) => !isSingle(data, 'singleGridOid'),
                    },
                    {
                        name: 'gridImport-oid',
                        label: 'grid_import_oid',
                        type: 'id',
                        tooltip: 'grid_import_oid_tooltip',
                        hidden: (data: WidgetData) => isSingle(data, 'singleGridOid'),
                    },
                    {
                        name: 'gridExport-oid',
                        label: 'grid_export_oid',
                        type: 'id',
                        tooltip: 'grid_export_oid_tooltip',
                        hidden: (data: WidgetData) => isSingle(data, 'singleGridOid'),
                    },
                    { name: 'gridFactor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                    ...look('grid', COLORS.grid),
                ],
            },
            {
                name: 'battery',
                label: 'battery_node',
                fields: [
                    {
                        name: 'singleBatteryOid',
                        label: 'single_battery_oid',
                        type: 'checkbox',
                        tooltip: 'single_battery_oid_tooltip',
                        hidden: (data: WidgetData) => data.source === 'history',
                    },
                    {
                        name: 'battery-oid',
                        label: 'battery_oid',
                        type: 'id',
                        tooltip: 'battery_oid_tooltip',
                        hidden: (data: WidgetData) => !isSingle(data, 'singleBatteryOid'),
                    },
                    {
                        name: 'batteryInvert',
                        label: 'battery_invert',
                        type: 'checkbox',
                        tooltip: 'battery_invert_tooltip',
                        hidden: (data: WidgetData) => !isSingle(data, 'singleBatteryOid'),
                    },
                    {
                        name: 'batteryCharge-oid',
                        label: 'battery_charge_oid',
                        type: 'id',
                        tooltip: 'battery_charge_oid_tooltip',
                        hidden: (data: WidgetData) => isSingle(data, 'singleBatteryOid'),
                    },
                    {
                        name: 'batteryDischarge-oid',
                        label: 'battery_discharge_oid',
                        type: 'id',
                        tooltip: 'battery_discharge_oid_tooltip',
                        hidden: (data: WidgetData) => isSingle(data, 'singleBatteryOid'),
                    },
                    { name: 'batteryFactor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                    ...(icons
                        ? [{ name: 'soc-oid', label: 'soc_oid', type: 'id' as const, tooltip: 'soc_oid_tooltip' }]
                        : []),
                    ...look('battery', COLORS.battery),
                ],
            },
            {
                name: 'home',
                label: 'house',
                fields: [
                    {
                        name: 'home-oid',
                        label: 'house_consumption_oid',
                        type: 'id',
                        tooltip: 'flow_home_oid_tooltip',
                    },
                    { name: 'homeFactor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                    ...look('home'),
                ],
            },
            {
                name: 'consumers',
                label: 'group_consumers',
                fields: [
                    {
                        name: 'consumersCount',
                        label: 'consumers_count',
                        type: 'number',
                        min: 0,
                        max: 12,
                        default: 0,
                        tooltip: 'consumers_count_tooltip',
                    },
                    {
                        name: 'showRest',
                        label: 'show_rest',
                        type: 'checkbox',
                        tooltip: 'show_rest_tooltip',
                        hidden: '!data.consumersCount',
                    },
                    {
                        name: 'restName',
                        label: 'rest_name',
                        tooltip: 'rest_name_tooltip',
                        hidden: '!data.consumersCount || !data.showRest',
                    },
                    ...(icons
                        ? [
                              {
                                  name: 'restIcon',
                                  label: 'icon',
                                  type: 'icon64' as const,
                                  tooltip: 'flow_icon_tooltip',
                                  hidden: '!data.consumersCount || !data.showRest',
                              },
                          ]
                        : []),
                ],
            },
            {
                name: 'consumer',
                label: 'group_consumer',
                indexFrom: 1,
                indexTo: 'consumersCount',
                fields: [
                    {
                        name: 'oid',
                        label: 'oid',
                        type: 'id',
                        tooltip: 'energy_value_oid_tooltip',
                        onChange: async (field, data, changeData, socket) => {
                            const object = data[field.name!] ? await socket.getObject(data[field.name!]) : null;
                            if (object?.common && !data[`name${field.index}`]) {
                                data[`name${field.index}`] = BalanceWidget.getText(object.common.name);
                                changeData(data);
                            }
                        },
                    },
                    { name: 'name', label: 'name', tooltip: 'flow_name_tooltip' },
                    { name: 'color', label: 'color', type: 'color', tooltip: 'flow_color_tooltip' },
                    ...(icons
                        ? [{ name: 'icon', label: 'icon', type: 'icon64' as const, tooltip: 'flow_icon_tooltip' }]
                        : []),
                    { name: 'factor', label: 'factor', type: 'number', default: 1, tooltip: 'factor_tooltip' },
                ],
            },
        ];
    }

    /** The attributes with the look of the values, to be put into the first group */
    static getValueFields(): RxWidgetInfoGroup['fields'] {
        return [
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
            { name: 'minFlow', label: 'min_flow', type: 'number', min: 0, tooltip: 'min_flow_tooltip' },
        ];
    }

    getCounters(): string[] {
        const data = this.state.rxData;
        const ids = [
            data['solar-oid'],
            data['gridImport-oid'],
            data['gridExport-oid'],
            data['batteryCharge-oid'],
            data['batteryDischarge-oid'],
            data['home-oid'],
        ];
        for (let i = 1; i <= (data.consumersCount || 0); i++) {
            ids.push(data[`oid${i}`]);
        }
        return ids.map(id => cleanOid(id));
    }

    /**
     * Get what came in and what went out of the grid or of the battery
     *
     * @param single - whether one data point holds both directions
     * @param oid - this data point, positive is what came into the house
     * @param inOid - data point with what came into the house
     * @param outOid - data point with what left the house
     * @param factor - multiplier of all of them
     * @returns Both directions, null for one that has no data point
     */
    private readBoth(
        single: boolean,
        oid: string,
        inOid: string,
        outOid: string,
        factor: number | string,
    ): { used: boolean; in: number | null; out: number | null } {
        if (single && !this.isHistory()) {
            const value = this.readEnergy(oid, factor);
            return {
                used: !!cleanOid(oid),
                in: value === null ? null : Math.max(value, 0),
                out: value === null ? null : Math.max(-value, 0),
            };
        }
        return {
            used: !!cleanOid(inOid) || !!cleanOid(outOid),
            in: this.readEnergy(inOid, factor),
            out: this.readEnergy(outOid, factor),
        };
    }

    getBalance(): Balance {
        const data = this.state.rxData;
        const solar = this.readEnergy(data['solar-oid'], data.solarFactor);
        const grid = this.readBoth(
            data.singleGridOid,
            data['grid-oid'],
            data['gridImport-oid'],
            data['gridExport-oid'],
            data.gridFactor,
        );
        const batteryFactor = parseFloat(data.batteryFactor as string) || 1;
        const battery = this.readBoth(
            data.singleBatteryOid,
            data['battery-oid'],
            data['batteryDischarge-oid'],
            data['batteryCharge-oid'],
            // A positive value means "the battery helps out", unless the inverter counts the other way round
            data.singleBatteryOid && !this.isHistory() && data.batteryInvert ? -batteryFactor : batteryFactor,
        );

        const flows = splitFlows({
            solar: solar || 0,
            gridImport: grid.in || 0,
            // Without a data point it is calculated, without a value (yet) it is none
            gridExport:
                grid.out ?? (grid.used && !cleanOid(data['gridExport-oid']) && !data.singleGridOid ? null : 0),
            charge: battery.out || 0,
            discharge: battery.in || 0,
            home: this.readEnergy(data['home-oid'], data.homeFactor),
        });

        const consumers: Consumer[] = [];
        let known = 0;
        for (let i = 1; i <= (data.consumersCount || 0); i++) {
            const value = this.readEnergy(data[`oid${i}`], data[`factor${i}`]);
            known += Math.max(value || 0, 0);
            consumers.push({
                name: data[`name${i}`] || cleanOid(data[`oid${i}`]).split('.').pop() || `#${i}`,
                value,
                color: data[`color${i}`] || COLORS.consumer,
                icon: data[`icon${i}`],
            });
        }
        if (consumers.length && data.showRest) {
            consumers.push({
                name: data.restName || BalanceWidget.t('rest'),
                value: Math.max(flows.home - known, 0),
                color: COLORS.consumer,
                icon: data.restIcon,
            });
        }

        const has = { solar: !!cleanOid(data['solar-oid']), grid: grid.used, battery: battery.used };
        return {
            // A widget that was just put on the page shows what it can do
            has: has.solar || has.grid || has.battery ? has : { solar: true, grid: true, battery: true },
            solar,
            // The state of charge is the one of now, which says nothing about last month
            soc: this.isHistory() && this.getTimeStart() ? null : this.readEnergy(data['soc-oid'], 1, true),
            flows,
            consumers,
        };
    }

    format(value: number | null): string {
        // Nobody reads the decimals of a number with four digits, and there is no room for them
        const decimals = Math.abs(value || 0) >= 1000 ? 0 : (this.state.rxData.decimals ?? 1);
        return formatValue(value, this.state.rxData.unit || 'W', decimals);
    }

    /**
     * Get the value from which on something flows at all
     *
     * @returns A value below it is shown as if it were 0
     */
    getThreshold(): number {
        const own = parseFloat(this.state.rxData.minFlow as string);
        if (own > 0) {
            return own;
        }
        // An inverter never holds the grid exactly at 0, and a few watts to and fro would only flicker
        const unit = this.state.rxData.unit || 'W';
        if (unit === 'W') {
            return 15;
        }
        return unit === 'kW' ? 0.015 : 0.5 / 10 ** (this.state.rxData.decimals ?? 1);
    }
}
