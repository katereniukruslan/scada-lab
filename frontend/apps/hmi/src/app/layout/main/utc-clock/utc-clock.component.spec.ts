import { TestBed } from '@angular/core/testing';

import { UtcClock } from './utc-clock.component';

describe('UtcClock', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows UTC with its label, whatever the time zone of the browser', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-14T23:30:05+02:00'));

        const fixture = TestBed.createComponent(UtcClock);
        await fixture.whenStable();

        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) {
            throw new Error('UtcClock did not render an element.');
        }
        expect(element.textContent.trim()).toBe('21:30:05 UTC');
    });
});
