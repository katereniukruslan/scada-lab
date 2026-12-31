import { TestBed } from '@angular/core/testing';

import { elements, renderComponent } from '../../../../testing';
import { workstationTimeFormat } from '../../../core/time';
import { TIME_FORMAT } from '../../../ui';
import { ConnectionBanner } from './connection-banner.component';

const ELEMENTS = {
    lost: 'connection-lost',
    tryNow: 'try-now',
} as const;

async function render(since: Date | null) {
    TestBed.configureTestingModule({ providers: [{ provide: TIME_FORMAT, useValue: workstationTimeFormat }] });
    const { fixture, element, change } = await renderComponent(ConnectionBanner, { since });

    return { fixture, change, banner: elements(element) };
}

describe('ConnectionBanner', () => {
    it('says since when, by the clock beside it, and that the values are not current', async () => {
        const { banner } = await render(new Date(2026, 11, 25, 14, 32, 10));
        const text = banner.text(ELEMENTS.lost).replace(/\s+/g, ' ');

        expect(text).toContain('No connection to the SCADA server since 25 Dec, 14:32:10');
        expect(text).toContain('not current');
    });

    it('is an empty live region while there is nothing to say, so that a loss is announced', async () => {
        const { change, banner } = await render(null);
        const region = banner.get(ELEMENTS.lost);
        expect(region.role).toBe('status');
        expect(banner.text(ELEMENTS.lost)).toBe('');
        expect(banner.has(ELEMENTS.tryNow)).toBe(false);

        await change({ since: new Date() });

        expect(banner.get(ELEMENTS.lost)).toBe(region);
        expect(banner.text(ELEMENTS.lost)).not.toBe('');
    });

    it('asks for an attempt at once', async () => {
        const { fixture, banner } = await render(new Date());
        const retried = vi.fn();
        fixture.componentInstance.retried.subscribe(retried);

        banner.get(ELEMENTS.tryNow).click();

        expect(retried).toHaveBeenCalledTimes(1);
    });
});
