import { elements, renderComponent } from '../../../../testing';
import type { LoadState } from '../../../core/loadable';
import { TagValue, type DataQuality, type QualityReason } from '../../../domain/telemetry';
import type { DeviationLevel } from '../../../ui';
import { TurbineTile } from './turbine-tile.component';

const AT = new Date('2026-12-30T10:00:00Z');

function power(quality: DataQuality, reason: QualityReason, value: number): TagValue {
    return TagValue.of({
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

const ELEMENTS = {
    name: 'turbine-name',
    indicator: 'power-indicator',
    deviation: 'deviation',
} as const;

async function render(
    tag: TagValue | null,
    { telemetry = 'result', overPower = null }: { telemetry?: LoadState; overPower?: DeviationLevel | null } = {},
) {
    const { element } = await renderComponent(TurbineTile, {
        turbine: { id: 'WTG01', scaleTopKw: 4320, power: tag, windSpeed: null, zones: [], overPower },
        telemetry,
    });

    return { element, tile: elements(element) };
}

describe('TurbineTile', () => {
    it('is calm when the value is Good: name and power, no reason, no deviation mark', async () => {
        const { element, tile } = await render(power('Good', 'None', 2701.25));

        expect(tile.text(ELEMENTS.name)).toBe('WTG01');
        expect(element.textContent).toContain('kW');
        expect(tile.has(ELEMENTS.deviation)).toBe(false);
        expect(element.classList.contains('critical')).toBe(false);
    });

    it('says why in words when the value is Bad, and marks the tile (S-02 A)', async () => {
        const { element, tile } = await render(power('Bad', 'CommFailure', 2701.25));

        expect(tile.text(ELEMENTS.deviation)).toBe('No answer');
        expect(tile.get(ELEMENTS.deviation).title).toBe('No answer from the data source');
        expect(element.classList.contains('critical')).toBe(true);
    });

    it('marks a questionable value as a warning, not as unreliable', async () => {
        const { element, tile } = await render(power('Uncertain', 'DeviceStale', 2701.25));

        expect(tile.text(ELEMENTS.deviation)).toBe('Frozen');
        expect(element.classList.contains('warning')).toBe(true);
    });

    it('says that the power is above the maximum, but not when the power itself is unreliable', async () => {
        const over = await render(power('Good', 'None', 5000), { overPower: 'critical' });

        expect(over.tile.text(ELEMENTS.deviation)).toBe('Above maximum');
        expect(over.element.classList.contains('critical')).toBe(true);

        const lost = await render(power('Bad', 'CommFailure', 5000), { overPower: 'critical' });

        expect(lost.tile.text(ELEMENTS.deviation)).toBe('No answer');
    });

    it('says so when the turbine has no power tag, instead of showing 0', async () => {
        const { element, tile } = await render(null);

        expect(element.textContent).toContain('No active power tag');
        expect(tile.get(ELEMENTS.indicator).querySelector('.pointer')).toBeNull();
    });

    it.each([
        ['…', 'loading'],
        ['No data', 'error'],
    ] as const)('without a snapshot says "%s", not that the tag is missing', async (text, telemetry) => {
        const { element } = await render(null, { telemetry });

        expect(element.textContent).toContain(text);
        expect(element.textContent).not.toContain('No active power tag');
    });

    it('keeps the pointer at the last value of a lost turbine, but not as a current one', async () => {
        const { tile } = await render(power('Bad', 'CommFailure', 1800));

        expect(tile.get(ELEMENTS.indicator).querySelector('.pointer')?.getAttribute('style')).toContain(
            'translateY(101.333',
        );
        expect(tile.get(ELEMENTS.indicator).dataset['state']).toBe('unreliable');
    });
});
