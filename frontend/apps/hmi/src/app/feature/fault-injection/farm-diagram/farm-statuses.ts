import { formatNumber } from '@angular/common';

import type { Condition, MimicStatuses, NodeStatus } from '@scadalab/mimic';

import type { LoadState } from '../../../core/loadable';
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

/** What stands in place of a value that is not there. */
export const MISSING_TEXTS: Record<LoadState, { readonly text: string; readonly label: string }> = {
    loading: { text: FARM_DIAGRAM_TEXTS.loading, label: FARM_DIAGRAM_TEXTS.loadingLabel },
    error: { text: FARM_DIAGRAM_TEXTS.noData, label: FARM_DIAGRAM_TEXTS.noData },
    result: { text: FARM_DIAGRAM_TEXTS.noData, label: FARM_DIAGRAM_TEXTS.noData },
    stale: { text: FARM_DIAGRAM_TEXTS.noData, label: FARM_DIAGRAM_TEXTS.noData },
};

/** The binding of the farm to the diagram engine (ADR-0036): the engine and its symbols know no tags and no kW. */
export function farmStatuses(views: readonly TurbineView[], telemetry: LoadState): MimicStatuses {
    return {
        nodes: new Map([
            ...[...EQUIPMENT_NAMES].map(([id, name]): [string, NodeStatus] => [id, equipmentStatus(name)]),
            ...views.map((view): [string, NodeStatus] => [
                view.turbine.id,
                // Only a received list of tags can tell that a tag is missing.
                telemetry === 'result' || telemetry === 'stale' ? turbineStatus(view) : emptyStatus(view, telemetry),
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

function emptyStatus({ turbine, zones }: TurbineView, telemetry: LoadState): NodeStatus {
    const { text, label } = MISSING_TEXTS[telemetry];

    return { condition: 'unknown', lines: [text], level: null, zones, label: `${turbine.id}, ${label}` };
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
