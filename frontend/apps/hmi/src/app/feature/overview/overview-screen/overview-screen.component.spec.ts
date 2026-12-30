import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStore } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { PlantStructureStore, type PlantStructure } from '../../../domain/plant-structure';
import { tagValue, TelemetryStore, type QualityReason, type TagValue } from '../../../domain/telemetry';
import { OverviewScreen } from './overview-screen.component';

const AT = new Date('2026-12-30T10:00:00Z');

function power(device: string, source: string, reason: QualityReason): TagValue {
    return tagValue({
        name: `${device}.ActivePower`,
        value: 2701.25,
        unit: 'kW',
        source,
        quality: reason === 'None' ? 'Good' : 'Bad',
        reason,
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

const STRUCTURE: PlantStructure = {
    feeders: [
        { id: 'A', turbines: [{ id: 'WTG01', ratedPowerKw: 3600, maxPowerKw: 3960 }] },
        { id: 'B', turbines: [{ id: 'WTG02', ratedPowerKw: 4200, maxPowerKw: 4620 }] },
    ],
};

async function render(initial: readonly TagValue[], structure: Loadable<PlantStructure> = Loadable.result(STRUCTURE)) {
    const data = signal<Loadable<{ sequence: number; tags: readonly TagValue[] }>>(
        Loadable.result({ sequence: 1, tags: initial }),
    );
    const receive = (tags: readonly TagValue[]) => {
        data.set(Loadable.result({ sequence: 2, tags }));
    };
    TestBed.configureTestingModule({
        providers: [
            { provide: ConnectionStore, useValue: { longLostSince: signal(null) } },
            { provide: TelemetryStore, useValue: { data } },
            { provide: PlantStructureStore, useValue: { structure: signal(structure) } },
        ],
    });
    const fixture = TestBed.createComponent(OverviewScreen);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('OverviewScreen did not render an element.');
    }
    const notices = () =>
        [...element.querySelectorAll('hmi-screen-frame > hmi-notice-text > span')].map((line) =>
            line.textContent.trim(),
        );

    return { fixture, data, receive, element, notices };
}

describe('OverviewScreen', () => {
    it('H1: says once that the gateway is silent, keeps the last values, and names what is left when it answers', async () => {
        const { fixture, receive, element, notices } = await render([
            power('WTG01', 'TurbineGateway', 'CommFailure'),
            power('WTG02', 'TurbineGateway', 'CommFailure'),
        ]);

        expect(notices()).toEqual(['TurbineGateway: no answer. 2 turbines affected.']);
        expect(element.querySelectorAll('hmi-turbine-tile.critical')).toHaveLength(2);

        receive([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'DeviceUnreachable')]);
        await fixture.whenStable();

        expect(notices()).toEqual(['No reliable data: WTG02.']);

        receive([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'None')]);
        await fixture.whenStable();

        expect(notices()).toEqual([]);
    });

    it('H6: turbines with a connection of their own are named, not their sources', async () => {
        const { notices } = await render([
            power('WTG01', 'WTG01', 'CommFailure'),
            power('WTG02', 'WTG02', 'CommFailure'),
        ]);

        expect(notices()).toEqual(['No reliable data: WTG01, WTG02.']);
    });

    it('shows every turbine of the structure on its feeder, also one without tags', async () => {
        const { element } = await render([power('WTG01', 'WTG01', 'None')]);
        const feeders = [...element.querySelectorAll('section')].map((section) => [
            section.querySelector('h2')?.textContent,
            section.querySelector('h3')?.textContent,
        ]);

        expect(feeders).toEqual([
            ['Feeder A', 'WTG01'],
            ['Feeder B', 'WTG02'],
        ]);
        expect(element.querySelectorAll('hmi-turbine-tile')[1]?.textContent).toContain('No active power tag');
    });

    it('says why there are no turbines when the structure did not come', async () => {
        const { element, notices } = await render([], { state: 'error', error: 'The SCADA server does not answer.' });

        expect(notices()).toEqual(['The SCADA server does not answer.']);
        expect(element.querySelector('hmi-placeholder')?.textContent).toBe('No data');
    });

    it('marks the turbines as old by the telemetry, not by the structure', async () => {
        const { fixture, element, data } = await render(
            [power('WTG01', 'WTG01', 'None')],
            Loadable.toStale(Loadable.result(STRUCTURE)),
        );
        expect(element.querySelector('.feeders.hmi-stale')).toBeNull();

        data.update(Loadable.toStale);
        await fixture.whenStable();

        expect(element.querySelector('.feeders.hmi-stale')).not.toBeNull();
    });

    it('says that the structure is old, and does not dim values that are live', async () => {
        const { element, notices } = await render([power('WTG01', 'WTG01', 'None'), power('WTG02', 'WTG02', 'None')], {
            state: 'stale',
            last: STRUCTURE,
            error: 'The structure cannot be read.',
        });

        expect(notices()).toEqual(['The structure cannot be read.']);
        expect(element.querySelector('.feeders')?.classList).not.toContain('hmi-stale');
    });
});
