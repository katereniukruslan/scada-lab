import { TestBed } from '@angular/core/testing';

import { CHANNEL_STATES, type ChannelState } from '../../../core/channels';
import { ConnectionStatus } from './connection-status.component';

async function render(state: ChannelState | null): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(ConnectionStatus);
    fixture.componentRef.setInput('state', state);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('ConnectionStatus did not render an element.');
    }

    return element;
}

describe('ConnectionStatus', () => {
    it.each([
        ['connecting', 'Connecting'],
        ['connected', 'Connected'],
        ['disconnected', 'Offline'],
    ] as const)('says %s in words, not by colour alone', async (state, text) => {
        const element = await render(state);

        expect(element.querySelector('[role="status"]')?.textContent.trim()).toBe(text);
        expect(element.querySelector('.dot')?.classList.contains(state)).toBe(true);
    });

    it('has a distinct text for every state', async () => {
        const texts = await Promise.all(CHANNEL_STATES.map(async (state) => (await render(state)).textContent.trim()));

        expect(new Set(texts).size).toBe(CHANNEL_STATES.length);
    });

    it('claims nothing while no screen needs a live connection', async () => {
        expect((await render(null)).textContent.trim()).toBe('');
    });
});
