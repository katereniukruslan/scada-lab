import { deviceOf, groupByDevice } from './device';
import { tagValue, type TagValue } from './tag';

const AT = new Date('2026-12-30T10:00:00Z');

function tag(name: string): TagValue {
    return tagValue({
        name,
        value: 1,
        unit: 'kW',
        source: 'WTG01',
        quality: 'Good',
        reason: 'None',
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

describe('deviceOf', () => {
    it('reads the device from the tag name up to the first dot', () => {
        expect(deviceOf('WTG01.ActivePower')).toBe('WTG01');
        expect(deviceOf('WTG01.Wind.Speed')).toBe('WTG01');
    });

    it('finds no device in a name without one', () => {
        expect(deviceOf('PlantOutput')).toBeNull();
        expect(deviceOf('.ActivePower')).toBeNull();
    });
});

describe('groupByDevice', () => {
    it('groups the tags of each device, devices in name order', () => {
        const groups = groupByDevice([tag('WTG02.ActivePower'), tag('WTG01.ActivePower'), tag('WTG01.WindSpeed')]);

        expect(groups.map((group) => [group.device, group.tags.map((t) => t.name)])).toEqual([
            ['WTG01', ['WTG01.ActivePower', 'WTG01.WindSpeed']],
            ['WTG02', ['WTG02.ActivePower']],
        ]);
    });

    it('leaves out a tag that belongs to no device', () => {
        expect(groupByDevice([tag('PlantOutput')])).toEqual([]);
    });
});
