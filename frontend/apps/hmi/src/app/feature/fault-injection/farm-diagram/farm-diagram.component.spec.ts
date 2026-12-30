import { TestBed } from '@angular/core/testing';

import { LOADING, result, type Loadable } from '../../../core/loadable';
import { tagValue, type QualityReason, type TagSnapshot, type TagValue } from '../../../domain/telemetry';
import { FarmDiagram } from './farm-diagram.component';

const AT = new Date('2026-12-30T10:00:00Z');

function power(device: string, reason: QualityReason, value = 1800): TagValue {
    return tagValue({
        name: `${device}.ActivePower`,
        value,
        unit: 'kW',
        source: 'TurbineGateway',
        quality: reason === 'None' ? 'Good' : 'Bad',
        reason,
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

function received(...tags: readonly TagValue[]): Loadable<TagSnapshot> {
    return result({ sequence: 1, tags });
}

async function render(telemetry: Loadable<TagSnapshot>) {
    const fixture = TestBed.createComponent(FarmDiagram);
    fixture.componentRef.setInput('telemetry', telemetry);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('FarmDiagram did not render an element.');
    }
    const turbine = (id: string) => element.querySelector(`[data-node="${id}"]`);

    return { fixture, element, turbine };
}

describe('FarmDiagram', () => {
    it('draws eight turbines as SVG and marks only the one that is lost', async () => {
        const { element, turbine } = await render(
            received(power('WTG01', 'None'), power('WTG02', 'DeviceUnreachable')),
        );

        expect(element.querySelectorAll('[hmi-turbine-symbol]')).toHaveLength(8);
        expect(turbine('WTG01')?.querySelector('circle')).toBeInstanceOf(SVGElement);
        expect(turbine('WTG01')?.querySelector('[data-condition="normal"]')).not.toBeNull();
        expect(turbine('WTG02')?.querySelector('[data-condition="critical"]')).not.toBeNull();
        expect(turbine('WTG02')?.getAttribute('aria-label')).toBe(
            'WTG02, 1,800 kW, The gateway has no communication with the device',
        );
        expect(element.querySelector('.output')?.textContent).toContain('1 of 8 turbines with reliable data');
    });

    it('has the same structure before and after the first data: nothing moves when it comes (ADR-0037)', async () => {
        const { fixture, element, turbine } = await render(LOADING);
        const structure = () => [...element.querySelectorAll('*:not(.zone)')].map((node) => node.tagName);
        const before = structure();

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, loading data');

        fixture.componentRef.setInput('telemetry', received(power('WTG01', 'None')));
        await fixture.whenStable();

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, 1,800 kW');
        expect(structure()).toEqual(before);
    });

    it('says "No data" when the snapshot failed: not loading, and not a missing tag', async () => {
        const { turbine } = await render({ state: 'error', error: 'No answer.' });

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, No data');
    });

    it('shows on the bar how much a turbine gives and how much it should', async () => {
        const tag = (name: string, value: number) => ({ ...power('WTG01', 'None', value), name: `WTG01.${name}` });
        const { turbine } = await render(
            received(power('WTG01', 'None', 2250), tag('ExpectedPower', 3600), tag('ExpectedPowerMin', 2880)),
        );
        const place = (selector: string) => turbine('WTG01')?.querySelector<SVGElement>(selector)?.style.transform;

        expect(place('.load')).toBe('translateX(-45px) scaleX(45)');
        expect(place('.zone[data-kind="normal"]')).toMatch(/^translateX\(12\.6\d*px\) scaleX\(14\.[34]/);
        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, 2,250 kW');
        expect(turbine('WTG01')?.querySelector('.above.active')).toBeNull();
    });

    it('marks a power above the maximum on the bar and in words', async () => {
        const { turbine } = await render(
            received(power('WTG01', 'None', 4300), { ...power('WTG01', 'None', 2), name: 'WTG01.OverPower' }),
        );

        expect(turbine('WTG01')?.querySelectorAll('.above.active')).toHaveLength(2);
        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe(
            'WTG01, 4,300 kW, Power above the maximum of this turbine type',
        );
    });

    it('tells a stopped turbine from a lost one: 0 kW is a reliable value', async () => {
        const { turbine } = await render(received(power('WTG01', 'None', 0)));

        expect(turbine('WTG01')?.getAttribute('aria-label')).toBe('WTG01, 0 kW');
        expect(turbine('WTG03')?.getAttribute('aria-label')).toBe('WTG03, No tag');
    });
});
