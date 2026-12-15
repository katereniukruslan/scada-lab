import { TestBed } from '@angular/core/testing';
import { ScreenTitle } from './screen-title';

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
