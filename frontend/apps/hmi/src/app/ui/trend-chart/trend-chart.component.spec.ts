import { TestBed } from '@angular/core/testing';

import { TrendChart } from './trend-chart.component';
import type { TrendSpan } from './trend-span';

const at = (hour: number): Date => new Date(Date.UTC(2026, 11, 26, hour));

async function render(spans: readonly TrendSpan[]): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(TrendChart);
    fixture.componentRef.setInput('spans', spans);
    fixture.componentRef.setInput('from', at(18));
    fixture.componentRef.setInput('to', at(30));
    fixture.componentRef.setInput('unit', 'kW');
    fixture.componentRef.setInput('label', 'Power');
    fixture.componentRef.setInput('gapText', 'Nothing here');
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('TrendChart did not render an element.');

    return element;
}

const texts = (element: HTMLElement, selector: string): string[] =>
    [...element.querySelectorAll(selector)].map((found) => found.textContent.trim());

describe('TrendChart', () => {
    it('names the day at midnight UTC and the hours around it', async () => {
        const element = await render([{ from: at(18), to: at(30), min: 1000, max: 1000, state: 'reliable' }]);

        expect(texts(element, '.time')).toEqual(['18:00', '20:00', '22:00', '27 Dec', '02:00', '04:00', '06:00']);
        expect(texts(element, '.key li')).toEqual([]);
    });

    it('names in words what the marks mean', async () => {
        const element = await render([
            { from: at(18), to: at(20), min: 1000, max: 1000, state: 'reliable' },
            { from: at(20), to: at(21), min: 1000, max: 1000, state: 'unreliable' },
        ]);

        expect(texts(element, '.key li')).toEqual(['Unreliable', 'Nothing here']);
        expect(texts(element, '.zone')).toEqual(['', 'Nothing here']);
    });

    it('draws no line and no scale without spans', async () => {
        const element = await render([]);

        expect(element.querySelectorAll('path, .value')).toHaveLength(0);
        expect(texts(element, '.zone')).toEqual(['Nothing here']);
    });
});
