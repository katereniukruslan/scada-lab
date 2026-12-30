import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStore } from '../../core/channels';
import { ScreenFrame } from './screen-frame.component';

async function render() {
    const longLostSince = signal<Date | null>(null);
    TestBed.configureTestingModule({ providers: [{ provide: ConnectionStore, useValue: { longLostSince } }] });
    const fixture = TestBed.createComponent(ScreenFrame);
    fixture.componentRef.setInput('notice', { level: 'critical', text: 'The server does not answer.' });
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('ScreenFrame did not render an element.');
    const line = () => element.querySelector('[role="status"]');

    return { fixture, longLostSince, line, text: () => line()?.textContent.trim() };
}

describe('ScreenFrame', () => {
    it('keeps one line, with a notice or without: nothing below it moves (ADR-0037)', async () => {
        const { fixture, line, text } = await render();
        const before = line();
        expect(text()).toBe('The server does not answer.');

        fixture.componentRef.setInput('notice', null);
        await fixture.whenStable();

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
