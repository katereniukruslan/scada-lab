import type { Feeder } from '../../domain/plant-structure';
import type { TagValue } from '../../domain/telemetry';
import { overPowerLevel, powerZones, scaleTopKw } from '../../pattern/turbine-power';
import type { DeviationLevel, IndicatorZone } from '../../ui';

export interface OverviewTurbine {
    readonly id: string;
    readonly scaleTopKw: number;
    readonly power: TagValue | null;
    readonly windSpeed: TagValue | null;
    readonly zones: readonly IndicatorZone[];
    readonly overPower: DeviationLevel | null;
}

export interface OverviewFeeder {
    readonly id: string;
    readonly turbines: readonly OverviewTurbine[];
}

export function overviewFeeders(feeders: readonly Feeder[], tags: readonly TagValue[]): readonly OverviewFeeder[] {
    const byName = new Map(tags.map((tag) => [tag.name, tag]));

    return feeders.map(({ id, turbines }) => ({
        id,
        turbines: turbines.map((turbine) => {
            const limits = { id: turbine.id, ratedKw: turbine.ratedPowerKw, maxKw: turbine.maxPowerKw };

            return {
                id: turbine.id,
                scaleTopKw: scaleTopKw(limits),
                power: byName.get(`${turbine.id}.ActivePower`) ?? null,
                windSpeed: byName.get(`${turbine.id}.WindSpeed`) ?? null,
                zones: powerZones(byName, limits),
                overPower: overPowerLevel(byName, turbine.id),
            };
        }),
    }));
}
