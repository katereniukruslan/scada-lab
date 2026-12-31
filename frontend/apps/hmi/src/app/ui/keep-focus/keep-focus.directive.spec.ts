import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { elements, hostElement } from '../../../testing';
import { KeepFocus } from './keep-focus.directive';

const ELEMENTS = { list: 'list', button: 'button', outside: 'outside' } as const;

@Component({
    imports: [KeepFocus],
    template: `
        <div hmiKeepFocus data-testid="list">
            @for (id of ids(); track id) {
                <button type="button" data-testid="button">{{ id }}</button>
            }
        </div>
        <button type="button" data-testid="outside">Outside</button>
    `,
})
class Host {
    public readonly ids = signal(['a', 'b', 'c']);
}

async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const host = elements(hostElement(fixture));
    const show = async (...ids: string[]) => {
        fixture.componentInstance.ids.set(ids);
        await fixture.whenStable();
    };

    return { host, show, first: () => host.all(ELEMENTS.button)[0] };
}

describe('KeepFocus', () => {
    it('takes the focus of a button that goes away, and gives it to no other button (WCAG 2.4.3)', async () => {
        const { host, show, first } = await render();
        first()?.focus();

        await show('b', 'c');

        expect(document.activeElement).toBe(host.get(ELEMENTS.list));
    });

    it('leaves the focus where it is while its button stays', async () => {
        const { show, first } = await render();
        const button = first();
        button?.focus();

        await show('a', 'd');

        expect(document.activeElement).toBe(button);
    });

    it('does not take the focus from somewhere else, nor back after it was given up', async () => {
        const { host, show, first } = await render();
        first()?.focus();
        host.get(ELEMENTS.outside).focus();
        await show('b', 'c');
        expect(document.activeElement).toBe(host.get(ELEMENTS.outside));

        first()?.focus();
        first()?.blur();
        await Promise.resolve();
        await show('c');
        expect(document.activeElement).toBe(document.body);
    });
});
