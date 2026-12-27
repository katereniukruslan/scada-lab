import { TestBed } from '@angular/core/testing';

import { utcTime, workstationTime } from './time-display';

describe('workstationTime', () => {
    it.each([0, 6])('has an offset that agrees with the clock it shows (month %i)', (month) => {
        const noon = new Date(2026, month, 15, 12);
        const { utc, local } = TestBed.runInInjectionContext(() => ({ utc: utcTime(), local: workstationTime() }));

        expect(local.format(noon, 'short')).toBe('12:00');
        expect(utc.format(new Date(noon.getTime() + local.offsetMs(noon)), 'short')).toBe('12:00');
        expect(local.zoneName(noon)).toMatch(/^GMT/);
    });
});
