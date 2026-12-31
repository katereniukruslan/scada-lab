import { renderComponent } from '../../../testing';
import { ValueDisplay } from './value-display.component';

async function render(value: number | null, state: 'reliable' | 'questionable' | 'unreliable'): Promise<string> {
    const { element } = await renderComponent(ValueDisplay, { value, unit: 'kW', state });

    return element.textContent.replace(/\s+/g, ' ').trim();
}

describe('ValueDisplay', () => {
    it('shows a reliable value with its unit and no mark', async () => {
        expect(await render(2150, 'reliable')).toBe('2,150 kW');
    });

    it('shows "No data" for a missing value, never 0', async () => {
        expect(await render(null, 'unreliable')).toBe('No data (unreliable)');
    });

    it('keeps the last value of an unreliable tag and marks it in text', async () => {
        expect(await render(2150, 'unreliable')).toBe('2,150 kW (unreliable)');
    });
});
