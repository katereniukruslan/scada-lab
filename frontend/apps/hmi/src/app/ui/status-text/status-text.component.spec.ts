import { TestBed } from '@angular/core/testing';

import { StatusText, type StatusLevel } from './status-text.component';

async function render(level: StatusLevel, announce?: boolean): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(StatusText);
    fixture.componentRef.setInput('text', 'Reconnecting…');
    fixture.componentRef.setInput('level', level);
    if (announce !== undefined) {
        fixture.componentRef.setInput('announce', announce);
    }
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('StatusText did not render an element.');
    }

    return element;
}

describe('StatusText', () => {
    it.each(['normal', 'warning', 'critical'] as const)('says a %s status in words', async (level) => {
        expect((await render(level)).textContent.trim()).toBe('Reconnecting…');
    });

    it('is not a live region unless asked: ADR-0016 keeps announcements for changes of state', async () => {
        expect((await render('warning')).querySelector('[role]')).toBeNull();
    });

    it('is a live region when it announces', async () => {
        expect((await render('warning', true)).querySelector('[role="status"]')).not.toBeNull();
    });
});
