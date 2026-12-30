import { signal } from '@angular/core';

import { LOADING, result, type Loadable } from '../../core/loadable';
import {
    tagValue,
    type DataQuality,
    type QualityReason,
    type TagSnapshot,
    type TagValue,
} from '../../domain/telemetry';
import { telemetryNotice } from './telemetry-notice';

const AT = new Date('2026-12-30T10:00:00Z');

function power(device: string, quality: DataQuality, reason: QualityReason): TagValue {
    return tagValue({
        name: `${device}.ActivePower`,
        value: 1800,
        unit: 'kW',
        source: 'TurbineGateway',
        quality,
        reason,
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

const SILENT = ['WTG01', 'WTG02'].map((device) => power(device, 'Bad', 'CommFailure'));

function setUp() {
    const data = signal<Loadable<TagSnapshot>>(LOADING);
    const received = (tags: readonly TagValue[]) => {
        data.set(result({ sequence: 1, tags }));
    };

    return { data, received, notice: () => telemetryNotice(data()) };
}

describe('telemetryNotice', () => {
    it('speaks while loading and about a lost source, and is silent when all is well', () => {
        const { received, notice } = setUp();
        expect(notice()).toEqual({ level: 'normal', text: 'Connecting to the SCADA server…' });

        received([]);
        expect(notice()).toBeNull();

        received(SILENT);
        expect(notice()).toEqual({ level: 'critical', text: 'TurbineGateway: no answer. 2 turbines affected.' });
    });

    it('says first what explains the rest: an error, then values that are not live', () => {
        const { data, notice } = setUp();
        data.set({ state: 'stale', last: { sequence: 1, tags: SILENT }, error: null });
        expect(notice()).toEqual({ level: 'warning', text: 'Not live. Showing the last received values.' });

        data.set({ state: 'error', error: 'The server does not answer.' });
        expect(notice()).toEqual({ level: 'critical', text: 'The server does not answer.' });
    });

    it('names the devices that lost their quality: the only place a screen reader hears it (ADR-0016, rule 4)', () => {
        const { received, notice } = setUp();
        received([power('WTG01', 'Good', 'None'), power('WTG02', 'Uncertain', 'DeviceStale')]);
        expect(notice()).toEqual({ level: 'warning', text: 'No reliable data: WTG02.' });

        received([power('WTG01', 'Bad', 'DeviceUnreachable'), power('WTG02', 'Uncertain', 'DeviceStale')]);
        expect(notice()).toEqual({ level: 'critical', text: 'No reliable data: WTG01, WTG02.' });

        // Right after a start of the SCADA nothing is polled yet: not a fault to announce.
        received([power('WTG01', 'Good', 'None'), power('WTG02', 'Bad', 'NoDataYet')]);
        expect(notice()).toBeNull();
    });

    it('keeps the line short when many devices are affected', () => {
        const { received, notice } = setUp();
        received([1, 2, 3, 4, 5, 6].map((n) => power(`WTG0${String(n)}`, 'Bad', 'DeviceUnreachable')));
        expect(notice()?.text).toBe('No reliable data: WTG01, WTG02, WTG03, WTG04 and 2 more.');
    });
});
