import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStore } from '../../core/channels';
import { TelemetryStore, type DataQuality, type QualityReason, type TagValue } from '../../domain/telemetry';
import { telemetryStatus } from './telemetry-status';

function power(device: string, quality: DataQuality, reason: QualityReason): TagValue {
    return {
        name: `${device}.ActivePower`,
        value: 1800,
        unit: 'kW',
        source: 'TurbineGateway',
        quality,
        reason,
        sourceTimestamp: null,
        receivedTimestamp: null,
    };
}

const SILENT = ['WTG01', 'WTG02'].map((device) => power(device, 'Bad', 'CommFailure'));

function setUp() {
    const store = {
        tags: signal<readonly TagValue[]>([]),
        isLoading: signal(true),
        hasData: signal(false),
        error: signal<string | null>(null),
        isLive: signal(false),
    };
    const longLostSince = signal<Date | null>(null);
    TestBed.configureTestingModule({
        providers: [
            { provide: TelemetryStore, useValue: store },
            { provide: ConnectionStore, useValue: { longLostSince } },
        ],
    });

    return { store, longLostSince, status: TestBed.runInInjectionContext(() => telemetryStatus()) };
}

describe('telemetryStatus', () => {
    it('speaks while loading and about a lost source, and is silent when all is well', () => {
        const { store, status } = setUp();
        expect(status()).toEqual({ level: 'normal', text: 'Connecting to the SCADA server…' });

        store.isLoading.set(false);
        store.hasData.set(true);
        store.isLive.set(true);
        expect(status()).toBeNull();

        store.tags.set(SILENT);
        expect(status()).toEqual({ level: 'critical', text: 'TurbineGateway: no answer. 2 turbines affected.' });
    });

    it('says first what explains the rest: an error, then values that are not live', () => {
        const { store, status } = setUp();
        store.tags.set(SILENT);
        store.hasData.set(true);
        expect(status()).toEqual({ level: 'warning', text: 'Not live. Showing the last received values.' });

        store.error.set('The server does not answer.');
        expect(status()).toEqual({ level: 'critical', text: 'The server does not answer.' });
    });

    it('names the devices that lost their quality: the only place a screen reader hears it (ADR-0016, rule 4)', () => {
        const { store, status } = setUp();
        store.hasData.set(true);
        store.isLive.set(true);

        store.tags.set([power('WTG01', 'Good', 'None'), power('WTG02', 'Uncertain', 'DeviceStale')]);
        expect(status()).toEqual({ level: 'warning', text: 'No reliable data: WTG02.' });

        store.tags.set([power('WTG01', 'Bad', 'DeviceUnreachable'), power('WTG02', 'Uncertain', 'DeviceStale')]);
        expect(status()).toEqual({ level: 'critical', text: 'No reliable data: WTG01, WTG02.' });

        // Right after a start of the SCADA nothing is polled yet: not a fault to announce.
        store.tags.set([power('WTG01', 'Good', 'None'), power('WTG02', 'Bad', 'NoDataYet')]);
        expect(status()).toBeNull();
    });

    it('keeps the line short when many devices are affected', () => {
        const { store, status } = setUp();
        store.hasData.set(true);
        store.isLive.set(true);

        store.tags.set([1, 2, 3, 4, 5, 6].map((n) => power(`WTG0${String(n)}`, 'Bad', 'DeviceUnreachable')));
        expect(status()?.text).toBe('No reliable data: WTG01, WTG02, WTG03, WTG04 and 2 more.');
    });

    it('leaves a long loss of the link to the banner: one message in one place', () => {
        const { store, longLostSince, status } = setUp();
        store.error.set('The server does not answer.');

        longLostSince.set(new Date());
        expect(status()).toBeNull();

        longLostSince.set(null);
        expect(status()).not.toBeNull();
    });
});
