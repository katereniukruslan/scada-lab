import type { TagValue } from '../../domain/telemetry';
import type { DeviationLevel, IndicatorZone } from '../../ui';

type Tags = ReadonlyMap<string, TagValue>;

interface Limits {
    readonly id: string;
    readonly ratedKw: number;
    readonly maxKw: number;
}

function goodValue(tags: Tags, name: string): number | null {
    const tag = tags.get(name);

    return tag?.quality === 'Good' ? tag.value : null;
}

/** What the server says about a power above the rated one; `null` when it is not above, or not known. */
export function overPowerLevel(tags: Tags, device: string): DeviationLevel | null {
    const level = goodValue(tags, `${device}.OverPower`);

    if (level === 1) return 'warning';

    return level === 2 ? 'critical' : null;
}

/** The top of the scale: room above the critical limit, 1.5 times the warning zone. For a maximum of 110 % it is 125 % of rated. */
export function scaleTopKw({ ratedKw, maxKw }: Limits): number {
    return maxKw + 1.5 * (maxKw - ratedKw);
}

/**
 * Less than normal for the wind, normal up to the expected power, then the two zones above rated. None for a turbine
 * that makes no power: an empty scale tells it from the working ones at a glance (ADR-0040).
 */
export function powerZones(tags: Tags, limits: Limits): readonly IndicatorZone[] {
    const { id, ratedKw, maxKw } = limits;
    const power = goodValue(tags, `${id}.ActivePower`);

    // Below 0 the turbine takes power from the grid.
    if (power !== null && power <= 0) return [];

    const expected = goodValue(tags, `${id}.ExpectedPower`);
    const minimum = goodValue(tags, `${id}.ExpectedPowerMin`);
    const level = overPowerLevel(tags, id);
    const above: readonly IndicatorZone[] = [
        { kind: 'warning', from: ratedKw, to: maxKw, active: level !== null },
        { kind: 'critical', from: maxKw, to: scaleTopKw(limits), active: level === 'critical' },
    ];

    if (expected === null || minimum === null || expected === 0) return above;

    return [{ kind: 'below', from: 0, to: minimum }, { kind: 'normal', from: minimum, to: expected }, ...above];
}
