import type { MimicSymbols } from '@scadalab/mimic';

import { BUSBAR_SYMBOL, CAPTION_SYMBOL, GRID_SYMBOL, TRANSFORMER_SYMBOL, TurbineSymbol } from '../../../ui/symbols';
import { TURBINE_CELL } from './farm.scheme';

export const FARM_SYMBOLS: MimicSymbols = {
    grid: GRID_SYMBOL,
    transformer: TRANSFORMER_SYMBOL,
    busbar: BUSBAR_SYMBOL,
    caption: CAPTION_SYMBOL,
    turbine: { component: TurbineSymbol, ports: { tap: { x: 0, y: -TURBINE_CELL.height / 2 } } },
};
