import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { TagStore, type QualityReason, type TagValue } from '../../../domain/telemetry';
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

async function render(initial: readonly TagValue[]) {
    const tags = signal(initial);
    const store = {
        tags,
        isLoading: signal(false),
        error: signal(null),
        hasData: signal(true),
        isLive: signal(true),
    };
    TestBed.configureTestingModule({ providers: [{ provide: TagStore, useValue: store }] });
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
    it('H1: says once that the gateway is silent, keeps the last values, and takes the line away when it answers', async () => {
        const { fixture, tags, element, notices } = await render([
            power('WTG01', 'TurbineGateway', 'CommFailure'),
            power('WTG02', 'TurbineGateway', 'CommFailure'),
        ]);

        expect(notices()).toEqual(['TurbineGateway: no answer. 2 turbines affected.']);
        expect(element.querySelectorAll('hmi-turbine-tile.critical')).toHaveLength(2);

        tags.set([power('WTG01', 'TurbineGateway', 'None'), power('WTG02', 'TurbineGateway', 'DeviceUnreachable')]);
        await fixture.whenStable();

        expect(notices()).toEqual([]);
    });

    it('H6: a turbine with a link of its own has its tile only, no line', async () => {
        const { notices } = await render([
            power('WTG01', 'WTG01', 'CommFailure'),
            power('WTG02', 'WTG02', 'CommFailure'),
        ]);

        expect(notices()).toEqual([]);
    });
});
