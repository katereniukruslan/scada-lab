import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Busy } from './busy.directive';

@Component({
    imports: [Busy],
    template: `
        <form (submit)="submitted($event)">
            <button type="submit" [hmiBusy]="isBusy()" (click)="clicked()"><span>Send</span></button>
        </form>
    `,
})
class Host {
    public readonly isBusy = signal(false);
    public readonly clicked = vi.fn();
    public readonly submitted = vi.fn((event: Event) => {
        event.preventDefault();
    });
}

async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const button = document.querySelector('button');
    const label = document.querySelector('span');

    if (button === null || label === null) throw new Error('No button.');

    return { host: fixture.componentInstance, button, label, stable: () => fixture.whenStable() };
}

describe('Busy', () => {
    it('lets a click through while nothing is on its way', async () => {
        const { host, button } = await render();

        button.click();

        expect(host.clicked).toHaveBeenCalledTimes(1);
        expect(host.submitted).toHaveBeenCalledTimes(1);
    });

    it('CMD-2: a busy button neither acts nor submits, and keeps the focus (WCAG 2.4.3)', async () => {
        const { host, button, label, stable } = await render();
        button.focus();
        host.isBusy.set(true);
        await stable();

        button.click();
        label.click();

        expect(host.clicked).not.toHaveBeenCalled();
        expect(host.submitted).not.toHaveBeenCalled();
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(document.activeElement).toBe(button);
    });
});
