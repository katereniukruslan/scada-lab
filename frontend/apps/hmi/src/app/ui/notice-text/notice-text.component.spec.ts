import { renderComponent } from '../../../testing';
import { NoticeText, type Notice } from './notice-text.component';

async function render(notice: Notice | null, announce = false) {
    const { element, change } = await renderComponent(NoticeText, { notice, announce });

    return { element, change, text: () => element.textContent.trim() };
}

describe('NoticeText', () => {
    it.each(['normal', 'warning', 'critical'] as const)('says a %s notice in words', async (level) => {
        expect((await render({ level, text: 'Reconnecting…' })).text()).toBe('Reconnecting…');
    });

    it('is not a live region unless asked: ADR-0016 keeps announcements for changes of state', async () => {
        const { element } = await render({ level: 'warning', text: 'Frozen' });

        expect(element.getAttribute('role')).toBeNull();
    });

    it('is a live region before its first notice: a new region is not always read', async () => {
        const { element, change, text } = await render(null, true);
        expect([element.getAttribute('role'), text()]).toEqual(['status', '']);

        await change({ notice: { level: 'critical', text: 'Offline' } });

        expect(text()).toBe('Offline');
    });
});
