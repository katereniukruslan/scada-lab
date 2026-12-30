import { lastKnownValue, type QualityReason, type TagValue } from '../../../domain/telemetry';
import { overPowerLevel, powerZones, scaleTopKw } from '../../../pattern/turbine-power';
import type { DeviationLevel, IndicatorZone } from '../../../ui';
import type { FarmTurbine } from './farm.scheme';

export type TurbineState = 'reliable' | 'questionable' | 'unreliable' | 'no-tag';

export interface TurbineView {
    readonly turbine: FarmTurbine;
    readonly state: TurbineState;
    readonly powerKw: number | null;
    readonly load: number | null;
    readonly reason: QualityReason;
    readonly zones: readonly IndicatorZone[];
    readonly overPower: DeviationLevel | null;
}

const STATES = { Good: 'reliable', Uncertain: 'questionable', Bad: 'unreliable' } as const;

export function turbineView(turbine: FarmTurbine, power: TagValue | undefined): TurbineView {
    if (power === undefined) {
        return { turbine, state: 'no-tag', powerKw: null, load: null, reason: 'None', zones: [], overPower: null };
    }
    const powerKw = lastKnownValue(power);
    const current = power.quality === 'Bad' ? null : powerKw;

    return {
        turbine,
        state: STATES[power.quality],
        powerKw,
        load: current === null ? null : Math.min(1, Math.max(0, current / scaleTopKw(turbine))),
        reason: power.reason,
        zones: [],
        overPower: null,
    };
}

export function turbineViews(turbines: readonly FarmTurbine[], tags: readonly TagValue[]): readonly TurbineView[] {
    const byName = new Map(tags.map((tag) => [tag.name, tag]));

    return turbines.map((turbine) => ({
        ...turbineView(turbine, byName.get(`${turbine.id}.ActivePower`)),
        overPower: overPowerLevel(byName, turbine.id),
        zones: powerZones(byName, turbine).map((zone) => ({
            ...zone,
            from: zone.from / scaleTopKw(turbine),
            to: zone.to / scaleTopKw(turbine),
        })),
    }));
}

export interface FarmOutput {
    readonly powerKw: number | null;
    readonly reliable: number;
    readonly total: number;
    readonly ratedKw: number;
}

/** A sum of turbine values, not a meter reading: losses in cables and the transformer are not in it. */
export function farmOutput(views: readonly TurbineView[]): FarmOutput {
    const values = views.flatMap((view) => (view.state === 'reliable' && view.powerKw !== null ? [view.powerKw] : []));

    return {
        powerKw: values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0),
        reliable: values.length,
        total: views.length,
        ratedKw: views.reduce((sum, view) => sum + view.turbine.ratedKw, 0),
    };
}
