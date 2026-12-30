import type { Scheme, SchemeCell, SchemeNode } from '@scadalab/mimic';

/** A turbine of the farm; its tags start with its id. */
export interface FarmTurbine {
    readonly id: string;
    readonly ratedKw: number;
    readonly maxKw: number;
}

const COLUMNS = [470, 750, 1030, 1310] as const;
const FEEDER_A_Y = 55;
const FEEDER_B_Y = 250;
const BUSBAR_X = 320;
const MIDDLE_Y = 152;

/** A turbine hangs on its cable: the top of its cell is where it is connected. */
export const TURBINE_CELL: SchemeCell = { width: 150, height: 160 };

const FEEDER_A = ['WTG01', 'WTG02', 'WTG03', 'WTG04'] as const;
const FEEDER_B = ['WTG05', 'WTG06', 'WTG07', 'WTG08'] as const;

/** 4 × 3.6 MW and 4 × 4.2 MW on two feeders (simulator/farms/demo-8.yaml). */
export const FARM_TURBINES: readonly FarmTurbine[] = [
    ...FEEDER_A.map((id) => ({ id, ratedKw: 3600, maxKw: 3960 })),
    ...FEEDER_B.map((id) => ({ id, ratedKw: 4200, maxKw: 4620 })),
];

/** What is not a turbine, with its name on the diagram. Nothing here is measured yet. */
export const EQUIPMENT_NAMES: ReadonlyMap<string, string> = new Map([
    ['grid', 'Grid 110 kV'],
    ['T1', '110/35 kV'],
    ['busbar', 'Busbar 35 kV'],
    ['feeder-a', 'Feeder A'],
    ['feeder-b', 'Feeder B'],
]);

function turbines(ids: readonly string[], cableY: number): readonly SchemeNode[] {
    return COLUMNS.flatMap((x, index) => {
        const id = ids[index];

        return id === undefined ? [] : [{ id, kind: 'turbine', x, y: cableY + TURBINE_CELL.height / 2 }];
    });
}

/** The cable of a feeder goes from the busbar through its turbines, one after another. */
function cable(ids: readonly string[]): Scheme['links'] {
    return ids.map((id, index) => {
        const previous = ids[index - 1] ?? 'busbar';

        return { id: `${previous}-${id}`, from: { node: previous }, to: { node: id } };
    });
}

/**
 * The demo farm. Hard-coded until the server has a plant structure (ADR-0008). No breakers: the SCADA has no switch
 * positions yet, and the diagram must not show a position nobody measured.
 */
export const FARM_SCHEME: Scheme = {
    size: { width: 1430, height: 418 },
    cells: { turbine: TURBINE_CELL },
    nodes: [
        { id: 'grid', kind: 'grid', x: 60, y: MIDDLE_Y },
        { id: 'T1', kind: 'transformer', x: 200, y: MIDDLE_Y },
        { id: 'busbar', kind: 'busbar', x: BUSBAR_X, y: MIDDLE_Y, length: 230 },
        { id: 'feeder-a', kind: 'caption', x: 375, y: FEEDER_A_Y - 12 },
        { id: 'feeder-b', kind: 'caption', x: 375, y: FEEDER_B_Y - 12 },
        ...turbines(FEEDER_A, FEEDER_A_Y),
        ...turbines(FEEDER_B, FEEDER_B_Y),
    ],
    links: [
        { id: 'grid-T1', from: { node: 'grid' }, to: { node: 'T1', port: 'high' } },
        { id: 'T1-busbar', from: { node: 'T1', port: 'low' }, to: { node: 'busbar' } },
        ...cable(FEEDER_A),
        ...cable(FEEDER_B),
    ],
};
