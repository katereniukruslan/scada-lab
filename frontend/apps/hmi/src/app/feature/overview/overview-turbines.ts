import { groupByDevice, type TagValue } from '../../domain/telemetry';

const ACTIVE_POWER = 'ActivePower';

export function overviewTurbines(tags: readonly TagValue[]) {
    return groupByDevice(tags).map(({ device, tags: deviceTags }) => ({
        device,
        power: deviceTags.find((tag) => tag.name === `${device}.${ACTIVE_POWER}`) ?? null,
    }));
}
