import { TestBed, type ComponentFixture } from '@angular/core/testing';

import { GalleryScreen } from './gallery-screen.component';

async function render(): Promise<{ fixture: ComponentFixture<GalleryScreen>; element: HTMLElement }> {
    const fixture = TestBed.createComponent(GalleryScreen);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('The gallery did not render an element.');
    }

    return { fixture, element };
}

function checkbox(element: HTMLElement, label: string): HTMLInputElement {
    const found = [...element.querySelectorAll('label.hmi-checkbox')]
        .find((candidate) => candidate.textContent.trim() === label)
        ?.querySelector('input');

    if (!(found instanceof HTMLInputElement)) {
        throw new Error(`No checkbox "${label}".`);
    }

    return found;
}

describe('GalleryScreen', () => {
    it('shows one column per theme, each scoping its own tokens', async () => {
        const { element } = await render();

        const themes = [...element.querySelectorAll('[data-hmi-theme]')].map((section) =>
            section.getAttribute('data-hmi-theme'),
        );
        expect(themes).toEqual(['light', 'dark']);
    });

    it('keeps every id unique across the theme columns: labels, popovers and tooltips point to their own copy', async () => {
        const { element } = await render();

        const ids = [...element.querySelectorAll('[id]')].map((node) => node.id);
        expect(ids.length).toBeGreaterThan(0);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('keeps the slider and its number field on one value', async () => {
        const { fixture, element } = await render();
        const slider = element.querySelector('input.hmi-slider');
        const number = slider?.parentElement?.querySelector('input.hmi-drag-value');

        if (!(slider instanceof HTMLInputElement) || !(number instanceof HTMLInputElement)) {
            throw new Error('No slider with a number field.');
        }

        number.value = '35';
        number.dispatchEvent(new Event('input'));
        await fixture.whenStable();

        expect(slider.value).toBe('35');
    });

    it('switches the density of the gallery only, never of the application (CR-008)', async () => {
        const { fixture, element } = await render();
        const comfortable = [...element.querySelectorAll('[role="toolbar"] button')].find(
            (button) => button.textContent.trim() === 'Comfortable',
        );

        if (!(comfortable instanceof HTMLButtonElement)) {
            throw new Error('No Comfortable button.');
        }
        comfortable.click();
        await fixture.whenStable();

        expect(element.querySelector('.themes')?.getAttribute('data-hmi-density')).toBe('comfortable');
        expect(comfortable.getAttribute('aria-pressed')).toBe('true');
        expect(document.documentElement.dataset['hmiDensity']).toBeUndefined();
    });

    it('keeps one radio group per theme column: a shared name would join both columns into one group', async () => {
        const { element } = await render();

        const names = new Set(
            [...element.querySelectorAll('.hmi-radio input')].map((input) => input.getAttribute('name')),
        );
        expect([...names]).toEqual(['word-order-light', 'word-order-dark']);
    });

    it('selects the clicked cell as an Angular Aria grid, so the row shows the selection', async () => {
        const { fixture, element } = await render();
        const grid = element.querySelector('table[role="grid"]');
        const cell = grid?.querySelectorAll('tbody [role="gridcell"]')[4]; // second row, first cell

        if (!(cell instanceof HTMLElement)) {
            throw new Error('No grid cell.');
        }
        cell.click();
        await fixture.whenStable();

        expect(cell.getAttribute('aria-selected')).toBe('true');
        expect(grid?.querySelectorAll('[aria-selected="true"]')).toHaveLength(1);
    });

    it('turns the grid back into a plain table and stripes it from the checkboxes', async () => {
        const { fixture, element } = await render();

        checkbox(element, 'Clickable rows').click();
        checkbox(element, 'Striped').click();
        await fixture.whenStable();

        const table = element.querySelector('table.hmi-table');
        expect(table?.getAttribute('role')).toBeNull();
        expect(table?.hasAttribute('data-striped')).toBe(true);
    });
});
