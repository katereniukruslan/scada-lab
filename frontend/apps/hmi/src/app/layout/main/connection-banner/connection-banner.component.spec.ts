import { TestBed } from '@angular/core/testing';

import { workstationTimeFormat } from '../../../core/time';
import { TIME_FORMAT } from '../../../ui';
import { ConnectionBanner } from './connection-banner.component';

async function render(since: Date | null) {
    TestBed.configureTestingModule({ providers: [{ provide: TIME_FORMAT, useValue: workstationTimeFormat }] });
    const fixture = TestBed.createComponent(ConnectionBanner);
    fixture.componentRef.setInput('since', since);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('ConnectionBanner did not render an element.');

    return { fixture, element };
}

describe('ConnectionBanner', () => {
    it('says since when, by the clock beside it, and that the values are not current', async () => {
        const { element } = await render(new Date(2026, 11, 25, 14, 32, 10));
        const text = element.querySelector('[role="status"]')?.textContent.replace(/\s+/g, ' ');

        expect(text).toContain('No connection to the SCADA server since 25 Dec, 14:32:10');
        expect(text).toContain('not current');
    });

    it('is an empty live region while there is nothing to say, so that a loss is announced', async () => {
        const { fixture, element } = await render(null);
        const region = element.querySelector('[role="status"]');
        expect(region?.textContent.trim()).toBe('');
        expect(element.querySelector('button')).toBeNull();

        fixture.componentRef.setInput('since', new Date());
        await fixture.whenStable();

        expect(element.querySelector('[role="status"]')).toBe(region);
        expect(region?.textContent.trim()).not.toBe('');
    });

    it('asks for an attempt at once', async () => {
        const { fixture, element } = await render(new Date());
        const retried = vi.fn();
        fixture.componentInstance.retried.subscribe(retried);

        element.querySelector('button')?.click();

        expect(retried).toHaveBeenCalledTimes(1);
    });
});
