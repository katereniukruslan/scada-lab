import { elements, renderComponent } from '../../../../testing';
import type { ChannelState } from '../../../core/channels';
import { ConnectionStatus } from './connection-status.component';

const ELEMENTS = {
    dot: 'connection-dot',
    state: 'connection-state',
} as const;

async function render(state: ChannelState | null) {
    const { element } = await renderComponent(ConnectionStatus, { state });

    return { status: elements(element) };
}

describe('ConnectionStatus', () => {
    it.each([
        ['connecting', 'Connecting'],
        ['connected', 'Connected'],
        ['disconnected', 'Offline'],
    ] as const)('says %s in words, not by colour alone', async (state, text) => {
        const { status } = await render(state);

        expect(status.text(ELEMENTS.state)).toBe(text);
        expect(status.get(ELEMENTS.state).role).toBe('status');
        expect(status.get(ELEMENTS.dot).classList).toContain(state);
    });

    it('claims nothing while no screen needs a live connection', async () => {
        const { status } = await render(null);

        expect(status.text(ELEMENTS.state)).toBe('');
        expect(status.has(ELEMENTS.dot)).toBe(false);
    });
});
