import { TestBed } from '@angular/core/testing';

import { TIME_DISPLAY } from '../time-display/time-display';
import { HOUR_AHEAD_FIXTURE, UTC_FIXTURE } from '../time-display/time-display.fixture';
import { Timestamp } from './timestamp.component';

async function render(time: Date | null, display = UTC_FIXTURE, format = 'time'): Promise<HTMLElement> {
    TestBed.configureTestingModule({ providers: [{ provide: TIME_DISPLAY, useValue: display }] });
    const fixture = TestBed.createComponent(Timestamp);
    fixture.componentRef.setInput('time', time);
    fixture.componentRef.setInput('format', format);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('Timestamp did not render an element.');

    return element;
}

describe('Timestamp', () => {
    const time = new Date('2026-12-14T23:30:05+02:00');

    it('shows UTC, whatever the time zone of the browser', async () => {
        expect((await render(time)).textContent.trim()).toBe('21:30:05');
    });

    it('shows another zone when a parent provides one, with the date when asked', async () => {
        expect((await render(time, HOUR_AHEAD_FIXTURE, 'dateTime')).textContent.trim()).toBe('14 Dec, 22:30:05');
    });

    it('gives machines the exact instant, and people the date in the title', async () => {
        const element = (await render(time)).querySelector('time');

        expect(element?.dateTime).toBe('2026-12-14T21:30:05.000Z');
        expect(element?.title).toMatch(/^14 December 2026, GMT/);
    });

    it('shows "No data" for a missing time, never an empty cell', async () => {
        expect((await render(null)).textContent.trim()).toBe('No data');
    });
});
