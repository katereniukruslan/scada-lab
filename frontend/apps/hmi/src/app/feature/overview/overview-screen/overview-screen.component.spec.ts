import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { elements, hostElement, provideFake } from '../../../../testing';
import { ConnectionStore } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { PlantStructureStore, type PlantStructure } from '../../../domain/plant-structure';
import { tagsByName, TagValue, TelemetryStore, type KnownTags, type QualityReason } from '../../../domain/telemetry';
import { OverviewScreen } from './overview-screen.component';

const AT = new Date('2026-12-30T10:00:00Z');

function power(device: string, source: string, reason: QualityReason): TagValue {
    return TagValue.of({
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

const ELEMENTS = {
    notice: 'screen-notice',
    feeders: 'feeders',
    feeder: 'feeder',
    feederName: 'feeder-name',
    turbine: 'turbine',
    turbineName: 'turbine-name',
} as const;

async function render(initial: readonly TagValue[], structure: Loadable<PlantStructure> = Loadable.result(STRUCTURE)) {
    const data = signal<Loadable<KnownTags>>(Loadable.result({ sequence: 1, tags: tagsByName(initial) }));
    const receive = (tags: readonly TagValue[]) => {
        data.set(Loadable.result({ sequence: 2, tags: tagsByName(tags) }));
    };
    TestBed.configureTestingModule({
        providers: [
            provideFake(ConnectionStore, { longLostSince: signal(null) }),
            provideFake(TelemetryStore, { data }),
            provideFake(PlantStructureStore, { structure: signal(structure) }),
        ],
    });
    const fixture = TestBed.createComponent(OverviewScreen);
    await fixture.whenStable();
    const element = hostElement(fixture);
    const screen = elements(element);
    const notice = () => screen.text(ELEMENTS.notice);

    return { fixture, data, receive, element, screen, notice };
}

describe('OverviewScreen', () => {
    it('H1: says once that the gateway is silent, keeps the last values, and names what is left when it answers', async () => {
        const { fixture, receive, screen, notice } = await render([
            power('WTG01', 'TurbineGateway', 'CommFailure'),
            power('WTG02', 'TurbineGateway', 'CommFailure'),
        ]);

        expect(notice()).toBe('TurbineGateway: no answer. 2 turbines affected.');
        expect(screen.all(ELEMENTS.turbine).map((tile) => tile.classList.contains('critical'))).toEqual([true, true]);

        receive([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'DeviceUnreachable')]);
        await fixture.whenStable();

        expect(notice()).toBe('No reliable data: WTG02.');

        receive([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'None')]);
        await fixture.whenStable();

        expect(notice()).toBe('');
    });

    it('H6: turbines with a connection of their own are named, not their sources', async () => {
        const { notice } = await render([
            power('WTG01', 'WTG01', 'CommFailure'),
            power('WTG02', 'WTG02', 'CommFailure'),
        ]);

        expect(notice()).toBe('No reliable data: WTG01, WTG02.');
    });

    it('shows every turbine of the structure on its feeder, also one without tags', async () => {
        const { screen } = await render([power('WTG01', 'WTG01', 'None')]);
        const feeders = screen.all(ELEMENTS.feeder).map((section) => {
            const feeder = elements(section);

            return [feeder.text(ELEMENTS.feederName), feeder.text(ELEMENTS.turbineName)];
        });

        expect(feeders).toEqual([
            ['Feeder A', 'WTG01'],
            ['Feeder B', 'WTG02'],
        ]);
        expect(screen.all(ELEMENTS.turbine)[1]?.textContent).toContain('No active power tag');
    });

    it('says why there are no turbines when the structure did not come', async () => {
        const { element, screen, notice } = await render([], {
            state: 'error',
            error: 'The SCADA server does not answer.',
        });

        expect(notice()).toBe('The SCADA server does not answer.');
        expect(screen.has(ELEMENTS.feeders)).toBe(false);
        expect(element.textContent).toContain('No data');
    });

    it('marks the turbines as old by the telemetry, not by the structure', async () => {
        const { fixture, screen, data } = await render(
            [power('WTG01', 'WTG01', 'None')],
            Loadable.toStale(Loadable.result(STRUCTURE)),
        );
        expect(screen.get(ELEMENTS.feeders).classList).not.toContain('hmi-stale');

        data.update(Loadable.toStale);
        await fixture.whenStable();

        expect(screen.get(ELEMENTS.feeders).classList).toContain('hmi-stale');
    });

    it('says that the structure is old, and does not dim values that are live', async () => {
        const { screen, notice } = await render([power('WTG01', 'WTG01', 'None'), power('WTG02', 'WTG02', 'None')], {
            state: 'stale',
            last: STRUCTURE,
            error: 'The structure cannot be read.',
        });

        expect(notice()).toBe('The structure cannot be read.');
        expect(screen.get(ELEMENTS.feeders).classList).not.toContain('hmi-stale');
    });
});
