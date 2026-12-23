import { TestBed } from '@angular/core/testing';

import { GalleryMimic } from './gallery-mimic.component';

describe('GalleryMimic', () => {
    it('draws the ring and shows the turbine between two cuts as lost', async () => {
        const fixture = TestBed.createComponent(GalleryMimic);
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('GalleryMimic did not render an element.');
        const label = (id: string) => element.querySelector(`[data-node="${id}"]`)?.getAttribute('aria-label');

        expect(element.querySelectorAll('[data-node] g')).toHaveLength(9);
        expect(element.querySelector('[data-node="sw01"] rect')).toBeInstanceOf(SVGElement);
        expect(label('WTG01')).toBe('WTG01');

        const boxes = element.querySelectorAll<HTMLInputElement>('input');
        boxes[0]?.click();
        await fixture.whenStable();

        expect(label('WTG01')).toBe('WTG01');

        boxes[1]?.click();
        await fixture.whenStable();

        expect(label('WTG01')).toBe('WTG01, No path');
        expect(label('WTG02')).toBe('WTG02');
    });
});
