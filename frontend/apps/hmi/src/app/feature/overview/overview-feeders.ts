import type { Feeder } from '../../domain/plant-structure';
import type { TagValue } from '../../domain/telemetry';
import { overPowerLevel, powerZones, scaleTopKw } from '../../pattern/turbine-power';

/** The turbines come from the structure, not from the tags: one without data is shown as such, not hidden (ADR-0039). */
export function overviewFeeders(feeders: readonly Feeder[], tags: readonly TagValue[]) {
    const byName = new Map(tags.map((tag) => [tag.name, tag]));

    return feeders.map(({ id, turbines }) => ({
        id,
        turbines: turbines.map((turbine) => {
            const limits = { id: turbine.id, ratedKw: turbine.ratedPowerKw, maxKw: turbine.maxPowerKw };

            return {
                ...turbine,
                scaleTopKw: scaleTopKw(limits),
                power: byName.get(`${turbine.id}.ActivePower`) ?? null,
                windSpeed: byName.get(`${turbine.id}.WindSpeed`) ?? null,
                zones: powerZones(byName, limits),
                overPower: overPowerLevel(byName, turbine.id),
            };
        }),
    }));
}
