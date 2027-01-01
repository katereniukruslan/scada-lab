import type { Feeder } from '../../domain/plant-structure';
import type { TagsByName, TagValue } from '../../domain/telemetry';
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

export function overviewFeeders(feeders: readonly Feeder[], tags: TagsByName): readonly OverviewFeeder[] {
    return feeders.map(({ id, turbines }) => ({
        id,
        turbines: turbines.map((turbine) => {
            const limits = { id: turbine.id, ratedKw: turbine.ratedPowerKw, maxKw: turbine.maxPowerKw };

            return {
                id: turbine.id,
                scaleTopKw: scaleTopKw(limits),
                power: tags.get(`${turbine.id}.ActivePower`) ?? null,
                windSpeed: tags.get(`${turbine.id}.WindSpeed`) ?? null,
                zones: powerZones(tags, limits),
                overPower: overPowerLevel(tags, turbine.id),
            };
        }),
    }));
}
