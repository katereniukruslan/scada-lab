import { TestBed } from '@angular/core/testing';

import type { LoadState } from '../../../core/loadable';
import { tagValue, type DataQuality, type QualityReason, type TagValue } from '../../../domain/telemetry';
import type { DeviationLevel } from '../../../ui';
import { TurbineTile } from './turbine-tile.component';

const AT = new Date('2026-12-30T10:00:00Z');

function power(quality: DataQuality, reason: QualityReason, value: number): TagValue {
    return tagValue({
        name: 'WTG01.ActivePower',
        value,
        unit: 'kW',
        source: 'WTG01',
        quality,
        reason,
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

async function render(
    tag: TagValue | null,
    { telemetry = 'result', overPower = null }: { telemetry?: LoadState; overPower?: DeviationLevel | null } = {},
): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(TurbineTile);
    fixture.componentRef.setInput('device', 'WTG01');
    fixture.componentRef.setInput('scaleTopKw', 4320);
    fixture.componentRef.setInput('overPower', overPower);
    fixture.componentRef.setInput('power', tag);
    fixture.componentRef.setInput('windSpeed', null);
    fixture.componentRef.setInput('telemetry', telemetry);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('TurbineTile did not render an element.');
    }

    return element;
}

describe('TurbineTile', () => {
    it('is calm when the value is Good: name and power, no reason, no deviation mark', async () => {
        const tile = await render(power('Good', 'None', 2701.25));

        expect(tile.querySelector('h3')?.textContent.trim()).toBe('WTG01');
        expect(tile.textContent).toContain('kW');
        expect(tile.querySelector('hmi-message-text')).toBeNull();
        expect(tile.classList.contains('critical')).toBe(false);
    });

    it('says why in words when the value is Bad, and marks the tile (S-02 A)', async () => {
        const tile = await render(power('Bad', 'CommFailure', 2701.25));

        expect(tile.querySelector('hmi-message-text')?.textContent.trim()).toBe('No answer');
        expect(tile.querySelector('[title]')?.getAttribute('title')).toBe('No answer from the data source');
        expect(tile.classList.contains('critical')).toBe(true);
    });

    it('marks a questionable value as a warning, not as unreliable', async () => {
        const tile = await render(power('Uncertain', 'DeviceStale', 2701.25));

        expect(tile.querySelector('hmi-message-text')?.textContent.trim()).toBe('Frozen');
        expect(tile.classList.contains('warning')).toBe(true);
    });

    it('says that the power is above the maximum, but not when the power itself is unreliable', async () => {
        const over = await render(power('Good', 'None', 5000), { overPower: 'critical' });

        expect(over.querySelector('hmi-message-text')?.textContent.trim()).toBe('Above maximum');
        expect(over.classList.contains('critical')).toBe(true);

        const lost = await render(power('Bad', 'CommFailure', 5000), { overPower: 'critical' });

        expect(lost.querySelector('hmi-message-text')?.textContent.trim()).toBe('No answer');
    });

    it('says so when the turbine has no power tag, instead of showing 0', async () => {
        const tile = await render(null);

        expect(tile.textContent).toContain('No active power tag');
        expect(tile.querySelector('.pointer')).toBeNull();
    });

    it.each([
        ['…', 'loading'],
        ['No data', 'error'],
    ] as const)('without a snapshot says "%s", not that the tag is missing', async (text, telemetry) => {
        const tile = await render(null, { telemetry });

        expect(tile.textContent).toContain(text);
        expect(tile.textContent).not.toContain('No active power tag');
    });

    it('keeps the pointer at the last value of a lost turbine, but not as a current one', async () => {
        const tile = await render(power('Bad', 'CommFailure', 1800));

        expect(tile.querySelector('.pointer')?.getAttribute('style')).toContain('translateY(101.333');
        expect(tile.querySelector('hmi-analog-indicator')?.getAttribute('data-state')).toBe('unreliable');
    });
});
