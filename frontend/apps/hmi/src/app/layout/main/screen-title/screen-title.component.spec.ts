import { elements, renderComponent } from '../../../../testing';
import { ScreenTitle } from './screen-title.component';

const ELEMENTS = {
    description: 'screen-description',
    path: 'screen-path',
    step: 'path-step',
} as const;

async function render(description: string | null, path: readonly string[] = []) {
    const { element } = await renderComponent(ScreenTitle, { heading: 'Tags', description, path });

    return { element, title: elements(element) };
}

describe('ScreenTitle', () => {
    it('is the one top-level heading of the screen', async () => {
        const { element, title } = await render('Every tag');

        expect([...element.querySelectorAll('h1')].map((h) => h.textContent.trim())).toEqual(['Tags']);
        expect(title.text(ELEMENTS.description)).toBe('Every tag');
    });

    it('renders no empty line when the screen has no description', async () => {
        const { title } = await render(null);

        expect(title.has(ELEMENTS.description)).toBe(false);
    });
});

describe('ScreenTitle path', () => {
    it('shows the way up to the screen, the screen itself marked as current', async () => {
        const { title } = await render(null, ['Diagnostics']);
        const steps = title.all(ELEMENTS.step);

        expect(title.get(ELEMENTS.path).ariaLabel).toBe('Screen path');
        expect(steps.map((step) => step.textContent.trim())).toEqual(['Diagnostics', 'Tags']);
        expect(steps.at(-1)?.getAttribute('aria-current')).toBe('page');
    });

    it('draws no path for a screen with no place in the menu', async () => {
        const { title } = await render('Every tag');

        expect(title.has(ELEMENTS.path)).toBe(false);
    });
});
