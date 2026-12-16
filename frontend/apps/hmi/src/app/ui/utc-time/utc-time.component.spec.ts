import { TestBed } from '@angular/core/testing';

import { UtcTime } from './utc-time.component';

async function render(time: Date | null, zone?: boolean): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(UtcTime);
    fixture.componentRef.setInput('time', time);
    if (zone !== undefined) {
        fixture.componentRef.setInput('zone', zone);
    }
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('UtcTime did not render an element.');
    }

    return element;
}

describe('UtcTime', () => {
    const time = new Date('2026-12-14T23:30:05+02:00');

    it('shows UTC, whatever the time zone of the browser', async () => {
        expect((await render(time)).textContent.trim()).toBe('21:30:05');
    });

    it('adds the zone label when asked', async () => {
        expect((await render(time, true)).textContent.trim()).toBe('21:30:05 UTC');
    });

    it('gives machines the exact instant', async () => {
        expect((await render(time)).querySelector('time')?.dateTime).toBe('2026-12-14T21:30:05.000Z');
    });

    it('shows "No data" for a missing time, never an empty cell', async () => {
        expect((await render(null)).textContent.trim()).toBe('No data');
    });
});
