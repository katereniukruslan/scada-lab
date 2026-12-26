import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStore } from '../../../core/channels';
import { StationLayoutStore, type StationLayout } from '../../../domain/station-layout';
import { TelemetryStore, type QualityReason, type TagValue } from '../../../domain/telemetry';
import { OverviewScreen } from './overview-screen.component';

function power(device: string, source: string, reason: QualityReason): TagValue {
    return {
        name: `${device}.ActivePower`,
        value: 2701.25,
        unit: 'kW',
        source,
        quality: reason === 'None' ? 'Good' : 'Bad',
        reason,
        sourceTimestamp: null,
        receivedTimestamp: null,
    };
}

const LAYOUT: StationLayout = {
    feeders: [
        { id: 'A', turbines: [{ id: 'WTG01', ratedPowerKw: 3600, maxPowerKw: 3960 }] },
        { id: 'B', turbines: [{ id: 'WTG02', ratedPowerKw: 4200, maxPowerKw: 4620 }] },
    ],
};

async function render(
    initial: readonly TagValue[],
    layout: StationLayout | null = LAYOUT,
    error: string | null = null,
) {
    const tags = signal(initial);
    const store = {
        tags,
        isLoading: signal(false),
        error: signal(null),
        hasData: signal(true),
        isLive: signal(true),
        isStale: signal(false),
    };
    const layoutStore = {
        layout: signal(layout),
        feeders: signal(layout?.feeders ?? []),
        error: signal(error),
        isLoading: signal(false),
    };
    TestBed.configureTestingModule({
        providers: [
            { provide: ConnectionStore, useValue: { longLostSince: signal(null) } },
            { provide: TelemetryStore, useValue: store },
            { provide: StationLayoutStore, useValue: layoutStore },
        ],
    });
    const fixture = TestBed.createComponent(OverviewScreen);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('OverviewScreen did not render an element.');
    }
    const notices = () =>
        [...element.querySelectorAll('hmi-status-line hmi-status-text')].map((line) => line.textContent.trim());

    return { fixture, tags, element, notices };
}

describe('OverviewScreen', () => {
    it('H1: says once that the gateway is silent, keeps the last values, and names what is left when it answers', async () => {
        const { fixture, tags, element, notices } = await render([
            power('WTG01', 'TurbineGateway', 'CommFailure'),
            power('WTG02', 'TurbineGateway', 'CommFailure'),
        ]);

        expect(notices()).toEqual(['TurbineGateway: no answer. 2 turbines affected.']);
        expect(element.querySelectorAll('hmi-turbine-tile.critical')).toHaveLength(2);

        tags.set([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'DeviceUnreachable')]);
        await fixture.whenStable();

        expect(notices()).toEqual(['No reliable data: WTG02.']);

        tags.set([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'None')]);
        await fixture.whenStable();

        expect(notices()).toEqual([]);
    });

    it('H6: turbines with a link of their own are named, not their sources', async () => {
        const { notices } = await render([
            power('WTG01', 'WTG01', 'CommFailure'),
            power('WTG02', 'WTG02', 'CommFailure'),
        ]);

        expect(notices()).toEqual(['No reliable data: WTG01, WTG02.']);
    });

    it('shows every turbine of the layout on its feeder, also one without tags', async () => {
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

    it('says why there are no turbines when the layout did not come', async () => {
        const { element } = await render([], null, 'The SCADA server does not answer.');

        expect(element.querySelector('hmi-empty-state')?.textContent).toBe('The SCADA server does not answer.');
    });
});
