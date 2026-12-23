import { formatNumber } from '@angular/common';

import type { Condition, MimicStates, NodeState } from '@scadalab/mimic';

import { qualityReasonText } from '../telemetry';
import { FARM_DIAGRAM_TEXTS, SHORT_REASONS } from './farm-diagram.texts';
import { EQUIPMENT_NAMES } from './farm.scheme';
import type { TurbineState, TurbineView } from './turbine-view';

const CONDITIONS: Record<TurbineState, Condition> = {
    reliable: 'normal',
    questionable: 'warning',
    unreliable: 'critical',
    'no-tag': 'unknown',
};

/** The binding of the farm to the diagram engine (ADR-0036): the engine and its symbols know no tags and no kW. */
export function farmStates(views: readonly TurbineView[], waiting = false): MimicStates {
    return {
        nodes: new Map([
            ...[...EQUIPMENT_NAMES].map(([id, name]): [string, NodeState] => [id, equipmentState(name)]),
            ...views.map((view): [string, NodeState] => [
                view.turbine.id,
                waiting ? waitingState(view.turbine.id) : turbineState(view),
            ]),
        ]),
    };
}

function turbineState(view: TurbineView): NodeState {
    const value = valueText(view);

    return {
        condition: CONDITIONS[view.state],
        lines: [value, SHORT_REASONS[view.reason]],
        level: view.load,
        label: [view.turbine.id, value, qualityReasonText(view.reason)].filter((part) => part !== '').join(', '),
    };
}

function waitingState(id: string): NodeState {
    return {
        condition: 'unknown',
        lines: [FARM_DIAGRAM_TEXTS.waiting],
        level: null,
        label: `${id}, ${FARM_DIAGRAM_TEXTS.waitingLabel}`,
    };
}

function valueText({ state, powerKw }: TurbineView): string {
    if (state === 'no-tag') return FARM_DIAGRAM_TEXTS.noTag;
    if (powerKw === null) return FARM_DIAGRAM_TEXTS.noData;

    return `${formatNumber(powerKw, 'en-US', '1.0-0')} ${FARM_DIAGRAM_TEXTS.unit}`;
}

/** Only a name: the SCADA measures nothing there, so the state is unknown, not normal. */
function equipmentState(name: string): NodeState {
    return { condition: 'unknown', lines: [name], level: null, label: name };
}
