import { workstationTimeFormat } from './time-format';

describe('workstationTimeFormat', () => {
    it.each([
        { season: 'winter', noon: '2026-01-15T12:00:00Z', shown: '13:00', zone: 'GMT+1', offsetMs: 3_600_000 },
        { season: 'summer', noon: '2026-07-15T12:00:00Z', shown: '14:00', zone: 'GMT+2', offsetMs: 7_200_000 },
    ])('shows the clock of the workstation in $season', ({ noon, shown, zone, offsetMs }) => {
        vi.stubEnv('TZ', 'Europe/Warsaw');
        onTestFinished(() => {
            vi.stubEnv('TZ', 'UTC');
        });
        const time = new Date(noon);

        expect(workstationTimeFormat.format(time, 'short')).toBe(shown);
        expect(workstationTimeFormat.zoneName(time)).toBe(zone);
        expect(workstationTimeFormat.offsetMs(time)).toBe(offsetMs);
    });
});
