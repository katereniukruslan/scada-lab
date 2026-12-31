import { renderComponent } from '../../../testing';
import { AnalogIndicator } from './analog-indicator.component';

async function pointer(value: number | null): Promise<string | null> {
    const { element } = await renderComponent(AnalogIndicator, { value, max: 3600, state: 'reliable' });
    const shape = element.querySelector('.pointer');

    return shape instanceof SVGElement ? shape.style.transform : null;
}

describe('AnalogIndicator', () => {
    it.each([
        ['0 at the bottom', 0, 168],
        ['the middle', 1800, 88],
        ['the maximum at the top', 3600, 8],
        ['a value above the scale at its top', 4000, 8],
        ['a value below 0 at the bottom', -20, 168],
    ])('points at %s', async (_name, value, y) => {
        expect(await pointer(value)).toBe(`translateY(${String(y)}px)`);
    });

    it('draws a zone from its lower to its upper value', async () => {
        const { element } = await renderComponent(AnalogIndicator, {
            value: 500,
            max: 1000,
            state: 'reliable',
            zones: [
                { kind: 'below', from: 0, to: 250 },
                { kind: 'normal', from: 250, to: 750 },
            ],
        });
        const zones = [...element.querySelectorAll<SVGElement>('.zone')];

        expect(zones.map((zone) => zone.style.transform)).toEqual([
            'translateY(128px) scaleY(40)',
            'translateY(48px) scaleY(80)',
        ]);
    });

    it('has no pointer without a value, unlike 0', async () => {
        expect(await pointer(null)).toBeNull();
    });

    it('turns the pointer into an arrow up only when the value does not fit', async () => {
        const { element, change } = await renderComponent(AnalogIndicator, {
            value: 3960,
            max: 3960,
            state: 'reliable',
        });
        const shape = () => element.querySelector('.pointer')?.getAttribute('d');
        const inside = shape();

        await change({ value: 3600 });
        expect(shape()).toBe(inside);

        await change({ value: 5000 });
        expect(shape()).not.toBe(inside);
    });
});
