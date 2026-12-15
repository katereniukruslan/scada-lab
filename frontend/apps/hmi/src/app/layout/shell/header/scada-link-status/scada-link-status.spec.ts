import { TestBed } from '@angular/core/testing';
import { SCADA_LINK_STATES, type ScadaLinkState } from '../../../../core/scada-link';
import { ScadaLinkStatus } from './scada-link-status';

async function render(state: ScadaLinkState | null): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(ScadaLinkStatus);
  fixture.componentRef.setInput('state', state);
  await fixture.whenStable();
  const element: unknown = fixture.nativeElement;
  if (!(element instanceof HTMLElement)) {
    throw new Error('ScadaLinkStatus did not render an element.');
  }
  return element;
}

describe('ScadaLinkStatus', () => {
  it.each([
    ['connecting', 'Connecting…'],
    ['connected', 'Live'],
    ['reconnecting', 'Reconnecting…'],
    ['disconnected', 'No connection'],
  ] as const)('says %s in words, not by colour alone', async (state, text) => {
    const element = await render(state);

    expect(element.querySelector('[role="status"]')?.textContent.trim()).toBe(text);
  });

  it('has a distinct text for every state', async () => {
    const texts = await Promise.all(SCADA_LINK_STATES.map(async (state) => (await render(state)).textContent.trim()));

    expect(new Set(texts).size).toBe(SCADA_LINK_STATES.length);
  });

  it('claims nothing while no screen needs a live link', async () => {
    expect((await render(null)).textContent.trim()).toBe('');
  });
});
