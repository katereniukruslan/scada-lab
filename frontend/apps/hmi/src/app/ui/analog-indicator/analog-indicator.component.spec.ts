import { TestBed } from '@angular/core/testing';

import { AnalogIndicator } from './analog-indicator.component';

async function pointer(value: number | null): Promise<string | null> {
    const fixture = TestBed.createComponent(AnalogIndicator);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('max', 3600);
    fixture.componentRef.setInput('state', 'reliable');
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('AnalogIndicator did not render an element.');
    }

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
        const fixture = TestBed.createComponent(AnalogIndicator);
        fixture.componentRef.setInput('value', 500);
        fixture.componentRef.setInput('max', 1000);
        fixture.componentRef.setInput('state', 'reliable');
        fixture.componentRef.setInput('zones', [
            { kind: 'below', from: 0, to: 250 },
            { kind: 'normal', from: 250, to: 750 },
        ]);
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('AnalogIndicator did not render an element.');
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
        const fixture = TestBed.createComponent(AnalogIndicator);
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('AnalogIndicator did not render an element.');
        const shape = async (value: number) => {
            fixture.componentRef.setInput('value', value);
            await fixture.whenStable();

            return element.querySelector('.pointer')?.getAttribute('d');
        };
        fixture.componentRef.setInput('max', 3960);
        fixture.componentRef.setInput('state', 'reliable');

        const inside = await shape(3960);

        expect(await shape(3600)).toBe(inside);
        expect(await shape(5000)).not.toBe(inside);
    });
});
