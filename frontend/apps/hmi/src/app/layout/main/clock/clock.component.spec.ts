import { TestBed } from '@angular/core/testing';

import { workstationTime } from '../../../core/time';
import { TIME_DISPLAY } from '../../../ui';
import { Clock } from './clock.component';

describe('Clock', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows the local time of this workstation, the zone is in the title', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 24, 19, 36, 1));

        TestBed.configureTestingModule({ providers: [{ provide: TIME_DISPLAY, useFactory: workstationTime }] });
        const fixture = TestBed.createComponent(Clock);
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('Clock did not render an element.');

        expect(element.textContent.trim()).toBe('19:36:01');
        expect(element.querySelector('time')?.title).toMatch(/^24 December 2026, GMT/);
    });
});
