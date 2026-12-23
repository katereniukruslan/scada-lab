import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { TagStore, type TagValue } from '../../../domain/telemetry';
import { TelemetryFrame } from './telemetry-frame.component';

const SILENT: readonly TagValue[] = ['WTG01', 'WTG02'].map((device) => ({
    name: `${device}.ActivePower`,
    value: 1800,
    unit: 'kW',
    source: 'TurbineGateway',
    quality: 'Bad',
    reason: 'CommFailure',
    sourceTimestamp: null,
    receivedTimestamp: null,
}));

async function render() {
    const store = {
        tags: signal<readonly TagValue[]>([]),
        isLoading: signal(true),
        error: signal<string | null>(null),
        isLive: signal(false),
    };
    TestBed.configureTestingModule({ providers: [{ provide: TagStore, useValue: store }] });
    const fixture = TestBed.createComponent(TelemetryFrame);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('TelemetryFrame did not render an element.');
    const line = element.querySelector('[role="status"]');

    return { fixture, store, element, line };
}

describe('TelemetryFrame', () => {
    it('keeps one status line through loading, live data and a lost source', async () => {
        const { fixture, store, element, line } = await render();

        expect(line?.textContent.trim()).toBe('Connecting to the SCADA server…');

        store.isLoading.set(false);
        store.isLive.set(true);
        await fixture.whenStable();

        expect(element.querySelector('[role="status"]')).toBe(line);
        expect(line?.textContent.trim()).toBe('');

        store.tags.set(SILENT);
        await fixture.whenStable();

        expect(line?.textContent.trim()).toBe('TurbineGateway: no answer. 2 turbines affected.');
    });

    it('says first what explains the rest: an error, then values that are not live', async () => {
        const { fixture, store, line } = await render();
        store.tags.set(SILENT);
        store.isLoading.set(false);
        await fixture.whenStable();

        expect(line?.textContent.trim()).toBe('Not live. Showing the last received values.');

        store.error.set('The server does not answer.');
        await fixture.whenStable();

        expect(line?.textContent.trim()).toBe('The server does not answer.');
    });
});
