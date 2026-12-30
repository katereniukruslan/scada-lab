import { TestBed } from '@angular/core/testing';

import { NoticeText, type Notice } from './notice-text.component';

async function render(notice: Notice | null, announce = false) {
    const fixture = TestBed.createComponent(NoticeText);
    const show = async (next: Notice | null) => {
        fixture.componentRef.setInput('notice', next);
        await fixture.whenStable();
    };
    fixture.componentRef.setInput('announce', announce);
    await show(notice);
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('NoticeText did not render an element.');

    return { element, show, text: () => element.textContent.trim() };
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
        const { element, show, text } = await render(null, true);
        expect([element.getAttribute('role'), text()]).toEqual(['status', '']);

        await show({ level: 'critical', text: 'Offline' });

        expect(text()).toBe('Offline');
    });
});
