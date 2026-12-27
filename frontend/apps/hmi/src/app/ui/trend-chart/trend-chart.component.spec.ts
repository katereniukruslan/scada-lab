import { DeferBlockState, TestBed } from '@angular/core/testing';

import { TIME_DISPLAY } from '../time-display/time-display';
import { HOUR_AHEAD_FIXTURE, UTC_FIXTURE } from '../time-display/time-display.fixture';
import { TrendChart } from './trend-chart.component';
import type { TrendSpan } from './trend-span';

const at = (hour: number): Date => new Date(Date.UTC(2026, 11, 26, hour));

async function render(spans: readonly TrendSpan[], display = UTC_FIXTURE) {
    TestBed.configureTestingModule({ providers: [{ provide: TIME_DISPLAY, useValue: display }] });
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

    const slider = element.querySelector('[role=slider]');

    if (!(slider instanceof HTMLElement)) throw new Error('TrendChart has no cursor.');
    const reading = async (): Promise<string | null> => {
        await fixture.whenStable();

        return slider.getAttribute('aria-valuetext');
    };
    const press = (key: string): Promise<string | null> => {
        slider.dispatchEvent(new KeyboardEvent('keydown', { key }));

        return reading();
    };

    return { fixture, element, slider, reading, press };
}

const texts = (element: HTMLElement, selector: string): string[] =>
    [...element.querySelectorAll(selector)].map((found) => found.textContent.trim());

describe('TrendChart', () => {
    it('names the zone of the clock its parent provides', async () => {
        const { element } = await render([], HOUR_AHEAD_FIXTURE);

        expect(texts(element, '.time-zone')).toEqual(['GMT+1']);
    });

    it('names in words what the marks mean', async () => {
        const { element } = await render([
            { from: at(18), to: at(20), min: 1000, max: 1000, mean: 1000, state: 'reliable' },
            { from: at(20), to: at(21), min: 1000, max: 1000, mean: 1000, state: 'unreliable' },
        ]);

        expect(texts(element, '.key li')).toEqual([
            'Reliable values: 1,000 kW',
            'Unreliable: 1 h',
            'Nothing here: 9 h',
        ]);
        expect(element.querySelectorAll('.zone')).toHaveLength(2);
        expect(texts(element, '.name')).toEqual(['Nothing here']);
    });

    it('says that nothing is there without spans', async () => {
        const { element } = await render([]);

        expect(texts(element, '.name')).toEqual(['Nothing here']);
        expect(texts(element, '.key li')).toEqual(['No reliable values', 'Nothing here: 12 h']);
    });

    it('says that the line is missing when its code did not load', async () => {
        const { fixture, element } = await render([]);
        const [canvas] = await fixture.getDeferBlocks();

        await canvas?.render(DeferBlockState.Error);

        expect(texts(element, '[role=status]')).toEqual(['The line could not be drawn. Reload the page.']);
    });

    describe('cursor', () => {
        const spans: readonly TrendSpan[] = [
            { from: at(18), to: at(20), min: 1000, max: 1480.5, mean: 1250, state: 'reliable' },
            { from: at(20), to: at(21), min: 990, max: 990, mean: 990, state: 'unreliable' },
            { from: at(23), to: at(24), min: null, max: null, mean: null, state: 'unreliable' },
            { from: at(24), to: at(30), min: 1200, max: 1200, mean: 1200, state: 'reliable' },
        ];

        it('reads every segment by keyboard, a gap too, and stops at the ends', async () => {
            const { slider, reading, press } = await render(spans);
            slider.focus();

            expect(await reading()).toBe('27 Dec, 00:00:00 UTC  1,200 kW');
            expect(await press('ArrowRight')).toBe('27 Dec, 00:00:00 UTC  1,200 kW');
            expect(await press('ArrowLeft')).toBe('26 Dec, 23:00:00 UTC  No data (unreliable)');
            expect(await press('ArrowLeft')).toBe('26 Dec, 21:00:00 UTC  Nothing here');
            expect(await press('ArrowLeft')).toBe('26 Dec, 20:00:00 UTC  990 kW (unreliable)');
            expect(await press('ArrowLeft')).toBe('26 Dec, 18:00:00 UTC  mean 1,250 kW, 1,000 to 1,480.5 kW');
            expect(await press('ArrowLeft')).toBe('26 Dec, 18:00:00 UTC  mean 1,250 kW, 1,000 to 1,480.5 kW');
        });

        it('jumps by a tenth of the range and to the ends', async () => {
            const { slider, press } = await render(spans);
            slider.focus();

            expect(await press('Home')).toContain('26 Dec, 18:00:00');
            expect(await press('PageUp')).toContain('26 Dec, 19:12:00');
            expect(await press('End')).toContain('27 Dec, 06:00:00');
            expect(await press('PageDown')).toContain('27 Dec, 04:48:00');
        });

        it('leaves other keys to the page', async () => {
            const { slider } = await render(spans);
            const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
            const arrow = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true });
            slider.dispatchEvent(tab);
            slider.dispatchEvent(arrow);

            expect([tab.defaultPrevented, arrow.defaultPrevented]).toEqual([false, true]);
        });

        it('follows the pointer, and goes back to the pinned place when it leaves', async () => {
            const { slider, reading } = await render(spans);
            vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 1200, 200));
            const pointer = (type: string, clientX = 0) => slider.dispatchEvent(new PointerEvent(type, { clientX }));

            pointer('pointermove', 350);
            expect(await reading()).toBe('26 Dec, 20:30:00 UTC  990 kW (unreliable)');

            pointer('pointerdown', 350);
            pointer('pointermove', 1300);
            expect(await reading()).toContain('27 Dec, 06:00:00');

            pointer('pointerleave');
            expect(await reading()).toContain('26 Dec, 20:30:00');
        });

        describe('selection', () => {
            async function selectable() {
                const rendered = await render(spans);
                const selected: unknown[] = [];
                rendered.fixture.componentRef.setInput('selectable', true);
                rendered.fixture.componentInstance.periodSelected.subscribe((period) => selected.push(period));
                await rendered.fixture.whenStable();
                rendered.slider.setPointerCapture = vi.fn();
                vi.spyOn(rendered.slider, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 1200, 200));
                const key = (name: string, shiftKey = false) =>
                    rendered.slider.dispatchEvent(new KeyboardEvent('keydown', { key: name, shiftKey }));
                const pointer = (type: string, clientX: number, pointerType = 'mouse') =>
                    rendered.slider.dispatchEvent(new PointerEvent(type, { clientX, pointerType }));

                return { ...rendered, selected, key, pointer };
            }

            it('takes a drag in either direction, and says how long it is', async () => {
                const { reading, pointer, selected } = await selectable();

                pointer('pointerdown', 500);
                pointer('pointermove', 300);
                expect(await reading()).toBe('26 Dec, 20:00:00 UTC to 26 Dec, 22:00:00 UTC  (2 h)');

                pointer('pointerup', 300);
                expect(selected).toEqual([{ from: at(20), to: at(22) }]);
            });

            it.each([
                ['a click', 'mouse', 302],
                ['a finger, which moves the cursor', 'touch', 500],
            ])('is not %s', async (_name, pointerType, end) => {
                const { pointer, selected } = await selectable();

                pointer('pointerdown', 300, pointerType);
                pointer('pointermove', end, pointerType);
                pointer('pointerup', end, pointerType);

                expect(selected).toEqual([]);
            });

            it('goes by keyboard: Shift with the arrows, then Enter', async () => {
                const { slider, key, selected } = await selectable();
                slider.focus();

                key('ArrowLeft', true);
                key('ArrowLeft', true);
                key('Enter');

                expect(selected).toEqual([{ from: at(21), to: at(24) }]);
            });

            it('is dropped by Escape and by a step without Shift', async () => {
                const { slider, key, selected } = await selectable();
                slider.focus();

                key('ArrowLeft', true);
                key('Escape');
                key('Enter');
                key('ArrowLeft', true);
                key('ArrowLeft');
                key('Enter');

                expect(selected).toEqual([]);
            });
        });

        it('stays at the edge when the range moves on', async () => {
            const { fixture, slider, press, reading } = await render(spans);
            slider.focus();
            await press('Home');
            fixture.componentRef.setInput('spans', spans.slice(1));
            fixture.componentRef.setInput('from', at(20));

            expect(await reading()).toBe('26 Dec, 20:00:00 UTC  990 kW (unreliable)');
        });
    });
});
