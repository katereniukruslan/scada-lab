import { formatNumber } from '@angular/common';

import type { Condition, MimicStatuses, NodeStatus } from '@scadalab/mimic';

import type { LoadState } from '../../../core/loadable';
import { TagValue, type DataQuality } from '../../../domain/telemetry';
import { QUALITY_REASON_SHORT_TEXTS, QUALITY_REASON_TEXTS } from '../../../pattern/telemetry';
import { OVER_POWER_TEXTS, scaleTopKw } from '../../../pattern/turbine-power';
import { FARM_DIAGRAM_TEXTS } from './farm-diagram.texts';
import { EQUIPMENT_NAMES } from './farm.scheme';
import type { TurbineView } from './turbine-view';

const CONDITIONS: Record<DataQuality, Condition> = {
    Good: 'normal',
    Uncertain: 'warning',
    Bad: 'critical',
};

export const MISSING_TEXTS: Record<LoadState, { readonly text: string; readonly label: string }> = {
    loading: { text: FARM_DIAGRAM_TEXTS.loading, label: FARM_DIAGRAM_TEXTS.loadingLabel },
    error: { text: FARM_DIAGRAM_TEXTS.noData, label: FARM_DIAGRAM_TEXTS.noData },
    result: { text: FARM_DIAGRAM_TEXTS.noData, label: FARM_DIAGRAM_TEXTS.noData },
    stale: { text: FARM_DIAGRAM_TEXTS.noData, label: FARM_DIAGRAM_TEXTS.noData },
};

export function farmStatuses(views: readonly TurbineView[], telemetry: LoadState): MimicStatuses {
    return {
        nodes: new Map([
            ...[...EQUIPMENT_NAMES].map(([id, name]): [string, NodeStatus] => [id, equipmentStatus(name)]),
            ...views.map((view): [string, NodeStatus] => [
                view.turbine.id,
                telemetry === 'result' || telemetry === 'stale' ? turbineStatus(view) : emptyStatus(view, telemetry),
            ]),
        ]),
    };
}

function turbineStatus(view: TurbineView): NodeStatus {
    const { power } = view;
    const powerKw = power === null ? null : TagValue.lastKnown(power);
    const value = power === null ? FARM_DIAGRAM_TEXTS.noTag : valueText(powerKw);
    const reason = power?.reason ?? 'None';
    const overText = view.overPower === null || reason !== 'None' ? null : OVER_POWER_TEXTS[view.overPower];

    return {
        condition: power === null ? 'unknown' : CONDITIONS[power.quality],
        lines: [value, overText?.short ?? QUALITY_REASON_SHORT_TEXTS[reason]],
        level:
            powerKw === null || power?.quality === 'Bad'
                ? null
                : Math.min(1, Math.max(0, powerKw / scaleTopKw(view.turbine))),
        zones: view.zones,
        label: [view.turbine.id, value, overText?.full ?? QUALITY_REASON_TEXTS[reason]]
            .filter((part) => part !== '')
            .join(', '),
    };
}

function emptyStatus({ turbine, zones }: TurbineView, telemetry: LoadState): NodeStatus {
    const { text, label } = MISSING_TEXTS[telemetry];

    return { condition: 'unknown', lines: [text], level: null, zones, label: `${turbine.id}, ${label}` };
}

function valueText(powerKw: number | null): string {
    if (powerKw === null) return FARM_DIAGRAM_TEXTS.noData;

    return `${formatNumber(powerKw, 'en-US', '1.0-0')} ${FARM_DIAGRAM_TEXTS.unit}`;
}

function equipmentStatus(name: string): NodeStatus {
    return { condition: 'unknown', lines: [name], level: null, label: name };
}
