import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideFake, renderComponent } from '../../../testing';
import { ConnectionStore } from '../../core/channels';
import { ScreenFrame } from './screen-frame.component';

async function render() {
    const longLostSince = signal<Date | null>(null);
    TestBed.configureTestingModule({ providers: [provideFake(ConnectionStore, { longLostSince })] });
    const { fixture, element, change } = await renderComponent(ScreenFrame, {
        notice: { level: 'critical', text: 'The server does not answer.' },
    });
    const line = () => element.querySelector('[role="status"]');

    return { fixture, change, longLostSince, line, text: () => line()?.textContent.trim() };
}

describe('ScreenFrame', () => {
    it('keeps one line, with a notice or without: nothing below it moves (ADR-0037)', async () => {
        const { change, line, text } = await render();
        const before = line();
        expect(text()).toBe('The server does not answer.');

        await change({ notice: null });

        expect(line()).toBe(before);
        expect(text()).toBe('');
    });

    it('says nothing while the banner in the header says that the connection is gone (ADR-0025)', async () => {
        const { fixture, longLostSince, text } = await render();

        longLostSince.set(new Date(0));
        await fixture.whenStable();
        expect(text()).toBe('');

        longLostSince.set(null);
        await fixture.whenStable();
        expect(text()).toBe('The server does not answer.');
    });
});
