import { TestBed } from '@angular/core/testing';

import { Timestamp } from './timestamp.component';

async function render(time: Date | null, inputs: Readonly<Record<string, string>>): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(Timestamp);
    fixture.componentRef.setInput('time', time);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('Timestamp did not render an element.');

    return element;
}

describe('Timestamp', () => {
    const time = new Date('2026-12-14T23:30:05+02:00');

    it('shows UTC, whatever the time zone of the browser', async () => {
        expect((await render(time, { zone: 'utc' })).textContent.trim()).toBe('21:30:05');
    });

    it('shows the time of this workstation, with the date when asked', async () => {
        const local = new Date(2026, 11, 25, 10, 45, 12);

        expect((await render(local, { zone: 'local' })).textContent.trim()).toBe('10:45:12');
        expect((await render(local, { zone: 'local', show: 'date-time' })).textContent.trim()).toBe('25 Dec, 10:45:12');
    });

    it('gives machines the exact instant, and people the date in the title', async () => {
        const element = (await render(time, { zone: 'utc' })).querySelector('time');

        expect(element?.dateTime).toBe('2026-12-14T21:30:05.000Z');
        expect(element?.title).toMatch(/^14 December 2026, GMT/);
    });

    it('shows "No data" for a missing time, never an empty cell', async () => {
        expect((await render(null, { zone: 'utc' })).textContent.trim()).toBe('No data');
    });
});
