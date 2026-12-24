import { formatNumber } from '@angular/common';

import type { Condition, MimicStatuses, NodeStatus } from '@scadalab/mimic';

import { QUALITY_REASON_SHORT_TEXTS, QUALITY_REASON_TEXTS } from '../../../pattern/telemetry';
import { OVER_POWER_TEXTS } from '../../../pattern/turbine-power';
import { FARM_DIAGRAM_TEXTS } from './farm-diagram.texts';
import { EQUIPMENT_NAMES } from './farm.scheme';
import type { TurbineState, TurbineView } from './turbine-view';

const CONDITIONS: Record<TurbineState, Condition> = {
    reliable: 'normal',
    questionable: 'warning',
    unreliable: 'critical',
    'no-tag': 'unknown',
};

/** What a turbine shows without a snapshot: only a loaded one can tell that a tag is missing. */
export type NoSnapshot = 'loading' | 'no-data';

/** The binding of the farm to the diagram engine (ADR-0036): the engine and its symbols know no tags and no kW. */
export function farmStatuses(views: readonly TurbineView[], noSnapshot: NoSnapshot | null = null): MimicStatuses {
    return {
        nodes: new Map([
            ...[...EQUIPMENT_NAMES].map(([id, name]): [string, NodeStatus] => [id, equipmentStatus(name)]),
            ...views.map((view): [string, NodeStatus] => [
                view.turbine.id,
                noSnapshot === null ? turbineStatus(view) : emptyStatus(view, noSnapshot),
            ]),
        ]),
    };
}

function turbineStatus(view: TurbineView): NodeStatus {
    const value = valueText(view);
    const overText = view.overPower === null || view.reason !== 'None' ? null : OVER_POWER_TEXTS[view.overPower];

    return {
        condition: CONDITIONS[view.state],
        lines: [value, overText?.short ?? QUALITY_REASON_SHORT_TEXTS[view.reason]],
        level: view.load,
        zones: view.zones,
        label: [view.turbine.id, value, overText?.full ?? QUALITY_REASON_TEXTS[view.reason]]
            .filter((part) => part !== '')
            .join(', '),
    };
}

function emptyStatus({ turbine, zones }: TurbineView, reason: NoSnapshot): NodeStatus {
    const { loading, loadingLabel, noData } = FARM_DIAGRAM_TEXTS;

    return {
        condition: 'unknown',
        lines: [reason === 'loading' ? loading : noData],
        level: null,
        zones,
        label: `${turbine.id}, ${reason === 'loading' ? loadingLabel : noData}`,
    };
}

function valueText({ state, powerKw }: TurbineView): string {
    if (state === 'no-tag') return FARM_DIAGRAM_TEXTS.noTag;
    if (powerKw === null) return FARM_DIAGRAM_TEXTS.noData;

    return `${formatNumber(powerKw, 'en-US', '1.0-0')} ${FARM_DIAGRAM_TEXTS.unit}`;
}

/** Only a name: the SCADA measures nothing there, so the status is unknown, not normal. */
function equipmentStatus(name: string): NodeStatus {
    return { condition: 'unknown', lines: [name], level: null, label: name };
}
