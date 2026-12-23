import type { QualityReason, TagValue } from '../../domain/telemetry';
import type { FarmTurbine } from './farm.scheme';

export type TurbineState = 'reliable' | 'questionable' | 'unreliable' | 'no-tag';

/** What the diagram knows about one turbine. */
export interface TurbineView {
    readonly turbine: FarmTurbine;
    readonly state: TurbineState;
    readonly powerKw: number | null;
    /** Power as a part of the rated power, 0 to 1; `null` when the value must not be read as current. */
    readonly load: number | null;
    readonly reason: QualityReason;
}

const STATES = { Good: 'reliable', Uncertain: 'questionable', Bad: 'unreliable' } as const;

/** The state of a symbol is a pure function of its tag (ADR-0008); missing data is never 0 (ADR-0002). */
export function turbineView(turbine: FarmTurbine, power: TagValue | undefined): TurbineView {
    if (power === undefined) {
        return { turbine, state: 'no-tag', powerKw: null, load: null, reason: 'None' };
    }
    const current = power.quality === 'Bad' ? null : power.value;

    return {
        turbine,
        state: STATES[power.quality],
        powerKw: power.value,
        load: current === null ? null : Math.min(1, Math.max(0, current / turbine.ratedKw)),
        reason: power.reason,
    };
}

export function turbineViews(turbines: readonly FarmTurbine[], tags: readonly TagValue[]): readonly TurbineView[] {
    const byName = new Map(tags.map((tag) => [tag.name, tag]));

    return turbines.map((turbine) => turbineView(turbine, byName.get(`${turbine.id}.ActivePower`)));
}

export interface FarmOutput {
    /** The sum over the turbines with reliable data; `null` when there is none, never 0. */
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
