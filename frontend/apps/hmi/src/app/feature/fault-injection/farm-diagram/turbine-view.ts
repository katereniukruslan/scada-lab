import type { TagsByName, TagValue } from '../../../domain/telemetry';
import { overPowerLevel, powerZones, scaleTopKw } from '../../../pattern/turbine-power';
import type { DeviationLevel, IndicatorZone } from '../../../ui';
import type { FarmTurbine } from './farm.scheme';

export interface TurbineView {
    readonly turbine: FarmTurbine;
    readonly power: TagValue | null;
    readonly zones: readonly IndicatorZone[];
    readonly overPower: DeviationLevel | null;
}

export function turbineViews(turbines: readonly FarmTurbine[], tags: TagsByName): readonly TurbineView[] {
    return turbines.map((turbine) => ({
        turbine,
        power: tags.get(`${turbine.id}.ActivePower`) ?? null,
        overPower: overPowerLevel(tags, turbine.id),
        zones: powerZones(tags, turbine).map((zone) => ({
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
    // TAG-9: only Good measurements contribute to the farm total.
    const values = views.flatMap(({ power }) => (power?.quality === 'Good' ? [power.value] : []));

    return {
        powerKw: values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0),
        reliable: values.length,
        total: views.length,
        ratedKw: views.reduce((sum, view) => sum + view.turbine.ratedKw, 0),
    };
}
