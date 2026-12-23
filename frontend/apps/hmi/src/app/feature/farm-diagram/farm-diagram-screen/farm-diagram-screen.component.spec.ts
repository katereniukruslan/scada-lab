import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { TagStore, type QualityReason, type TagValue } from '../../../domain/telemetry';
import { FarmDiagramScreen } from './farm-diagram-screen.component';

function power(device: string, reason: QualityReason, value = 1800): TagValue {
    return {
        name: `${device}.ActivePower`,
        value,
        unit: 'kW',
        source: 'TurbineGateway',
        quality: reason === 'None' ? 'Good' : 'Bad',
        reason,
        sourceTimestamp: null,
        receivedTimestamp: null,
    };
}

async function render(initial: readonly TagValue[], loaded = true) {
    const tags = signal(initial);
    const store = {
        tags,
        isLoading: signal(!loaded),
        error: signal(null),
        hasData: signal(loaded),
        isLive: signal(true),
    };
    TestBed.configureTestingModule({ providers: [{ provide: TagStore, useValue: store }] });
    const fixture = TestBed.createComponent(FarmDiagramScreen);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('FarmDiagramScreen did not render an element.');
    }
    const turbine = (id: string) => element.querySelector(`[data-node="${id}"]`);

    return { fixture, tags, store, element, turbine };
}

describe('FarmDiagramScreen', () => {
    it('draws eight turbines as SVG and marks only the one that is lost', async () => {
        const { fixture, tags, element, turbine } = await render([power('WTG01', 'None'), power('WTG02', 'None')]);

        expect(element.querySelectorAll('[hmi-turbine-symbol]')).toHaveLength(8);
        expect(turbine('WTG01')?.querySelector('circle')).toBeInstanceOf(SVGElement);
        expect(turbine('WTG02')?.getAttribute('aria-label')).toBe('WTG02, 1,800 kW');

        tags.set([power('WTG01', 'None'), power('WTG02', 'DeviceUnreachable')]);
        await fixture.whenStable();

        expect(turbine('WTG01')?.querySelector('[data-condition="normal"]')).not.toBeNull();
        expect(turbine('WTG02')?.querySelector('[data-condition="critical"]')).not.toBeNull();
        expect(turbine('WTG02')?.getAttribute('aria-label')).toBe(
            'WTG02, 1,800 kW, The gateway has no communication with the device',
        );
        expect(element.querySelector('.output')?.textContent).toContain('1 of 8 turbines with reliable data');
    });

    it('has the same structure before and after the first data: nothing moves when it comes (ADR-0037)', async () => {
        const { fixture, tags, store, element, turbine } = await render([], false);
        const structure = () =>
            [...element.querySelectorAll('*')]
                .filter((node) => !node.closest('[role="status"]'))
                .map((node) => node.tagName);
        const before = structure();

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, waiting for data');
        expect(element.querySelector('[role="status"]')?.textContent).toContain('Connecting');

        tags.set([power('WTG01', 'None')]);
        store.hasData.set(true);
        store.isLoading.set(false);
        await fixture.whenStable();

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, 1,800 kW');
        expect(structure()).toEqual(before);
    });

    it('tells a stopped turbine from a lost one: 0 kW is a reliable value', async () => {
        const { turbine } = await render([power('WTG01', 'None', 0)]);

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, 0 kW');
        expect(turbine('WTG03')?.getAttribute('aria-label')).toBe('WTG03, No tag');
    });

    it('says once that the gateway is silent', async () => {
        const { element } = await render([power('WTG01', 'CommFailure'), power('WTG02', 'CommFailure')]);

        expect(element.querySelector('hmi-status-line')?.textContent).toContain(
            'TurbineGateway: no answer. 2 turbines affected.',
        );
    });
});
