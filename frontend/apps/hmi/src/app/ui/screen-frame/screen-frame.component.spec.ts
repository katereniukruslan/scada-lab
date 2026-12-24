import { TestBed } from '@angular/core/testing';

import { ScreenFrame } from './screen-frame.component';

describe('ScreenFrame', () => {
    it('keeps one status line, with a message or without: nothing below it moves (ADR-0037)', async () => {
        const fixture = TestBed.createComponent(ScreenFrame);
        fixture.componentRef.setInput('status', { level: 'critical', text: 'The server does not answer.' });
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('ScreenFrame did not render an element.');
        const line = element.querySelector('[role="status"]');
        expect(line?.textContent.trim()).toBe('The server does not answer.');

        fixture.componentRef.setInput('status', null);
        await fixture.whenStable();

        expect(element.querySelector('[role="status"]')).toBe(line);
        expect(line?.textContent.trim()).toBe('');
    });
});
