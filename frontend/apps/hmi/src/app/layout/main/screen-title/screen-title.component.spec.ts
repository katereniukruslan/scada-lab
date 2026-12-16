import { TestBed } from '@angular/core/testing';

import { ScreenTitle } from './screen-title.component';

async function render(description: string | null): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(ScreenTitle);
    fixture.componentRef.setInput('heading', 'Tags');
    fixture.componentRef.setInput('description', description);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('ScreenTitle did not render an element.');
    }

    return element;
}

describe('ScreenTitle', () => {
    it('is the one top-level heading of the screen', async () => {
        const element = await render('Every tag');

        expect([...element.querySelectorAll('h1')].map((h) => h.textContent.trim())).toEqual(['Tags']);
        expect(element.querySelector('p')?.textContent.trim()).toBe('Every tag');
    });

    it('renders no empty line when the screen has no description', async () => {
        expect((await render(null)).querySelector('p')).toBeNull();
    });
});

describe('ScreenTitle path', () => {
    it('shows the way up to the screen, the screen itself marked as current', async () => {
        const fixture = TestBed.createComponent(ScreenTitle);
        fixture.componentRef.setInput('heading', 'Tags');
        fixture.componentRef.setInput('description', null);
        fixture.componentRef.setInput('path', ['Diagnostics']);
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) {
            throw new Error('ScreenTitle did not render an element.');
        }

        const steps = [...element.querySelectorAll('nav[aria-label="Screen path"] li')];
        expect(steps.map((step) => step.textContent.trim())).toEqual(['Diagnostics', 'Tags']);
        expect(steps.at(-1)?.getAttribute('aria-current')).toBe('page');
    });

    it('draws no path for a screen with no place in the menu', async () => {
        expect((await render('Every tag')).querySelector('nav')).toBeNull();
    });
});
