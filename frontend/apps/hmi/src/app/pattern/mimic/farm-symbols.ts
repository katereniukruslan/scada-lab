import type { MimicSymbols } from '@scadalab/mimic';

import { EquipmentSymbol } from './equipment-symbol/equipment-symbol.component';
import { TURBINE_CELL } from './farm.scheme';
import { TurbineSymbol } from './turbine-symbol/turbine-symbol.component';

/** The symbols of the farm diagram and where lines join them. */
export const FARM_SYMBOLS: MimicSymbols = {
    grid: { component: EquipmentSymbol, ports: { out: { x: 24, y: 0 } } },
    transformer: { component: EquipmentSymbol, ports: { high: { x: -40, y: 0 }, low: { x: 40, y: 0 } } },
    busbar: { component: EquipmentSymbol, ports: { rail: { along: 'y' } } },
    caption: { component: EquipmentSymbol, ports: {} },
    turbine: {
        component: TurbineSymbol,
        ports: { tap: { x: 0, y: -TURBINE_CELL.height / 2 } },
    },
};
