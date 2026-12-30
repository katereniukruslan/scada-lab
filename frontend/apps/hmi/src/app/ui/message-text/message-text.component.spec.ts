import { TestBed } from '@angular/core/testing';

import { MessageText, type Message } from './message-text.component';

async function render(message: Message | null, announce = false) {
    const fixture = TestBed.createComponent(MessageText);
    const show = async (next: Message | null) => {
        fixture.componentRef.setInput('message', next);
        await fixture.whenStable();
    };
    fixture.componentRef.setInput('announce', announce);
    await show(message);
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('MessageText did not render an element.');

    return { element, show, text: () => element.textContent.trim() };
}

describe('MessageText', () => {
    it.each(['normal', 'warning', 'critical'] as const)('says a %s message in words', async (level) => {
        expect((await render({ level, text: 'Reconnecting…' })).text()).toBe('Reconnecting…');
    });

    it('is not a live region unless asked: ADR-0016 keeps announcements for changes of state', async () => {
        const { element } = await render({ level: 'warning', text: 'Frozen' });

        expect(element.getAttribute('role')).toBeNull();
    });

    it('is a live region before its first message: a new region is not always read', async () => {
        const { element, show, text } = await render(null, true);
        expect([element.getAttribute('role'), text()]).toEqual(['status', '']);

        await show({ level: 'critical', text: 'Offline' });

        expect(text()).toBe('Offline');
    });
});
