import { TestBed } from '@angular/core/testing';

import type { DataQuality, QualityReason, TagValue } from '../../../domain/telemetry';
import { TurbineTile } from './turbine-tile.component';

function power(quality: DataQuality, reason: QualityReason, value: number | null): TagValue {
    return {
        name: 'WTG01.ActivePower',
        value,
        unit: 'kW',
        source: 'WTG01',
        quality,
        reason,
        sourceTimestamp: null,
        receivedTimestamp: null,
    };
}

async function render(tag: TagValue | null): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(TurbineTile);
    fixture.componentRef.setInput('device', 'WTG01');
    fixture.componentRef.setInput('power', tag);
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

        expect(tile.querySelector('h2')?.textContent.trim()).toBe('WTG01');
        expect(tile.textContent).toContain('kW');
        expect(tile.querySelector('hmi-status-text')).toBeNull();
        expect(tile.classList.contains('critical')).toBe(false);
    });

    it('says why in words when the value is Bad, and marks the tile (S-02 A)', async () => {
        const tile = await render(power('Bad', 'CommFailure', 2701.25));

        expect(tile.querySelector('hmi-status-text')?.textContent.trim()).toBe('No answer from the data source');
        expect(tile.classList.contains('critical')).toBe(true);
    });

    it('marks a questionable value as a warning, not as unreliable', async () => {
        const tile = await render(power('Uncertain', 'DeviceStale', 2701.25));

        expect(tile.querySelector('hmi-status-text')?.textContent.trim()).toBe('Device heartbeat frozen');
        expect(tile.classList.contains('warning')).toBe(true);
    });

    it('says so when the turbine has no power tag, instead of showing 0', async () => {
        const tile = await render(null);

        expect(tile.textContent).toContain('No active power tag');
    });
});
