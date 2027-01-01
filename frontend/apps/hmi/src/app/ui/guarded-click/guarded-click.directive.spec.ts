import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { hostElement } from '../../../testing';
import { GuardedClick } from './guarded-click.directive';

@Component({
    imports: [GuardedClick],
    template: `
        <button type="button" [hmiGuardedClick]="key()" (guardedClick)="accepted()" (clickRejected)="rejected()">
            Confirm
        </button>
    `,
})
class Host {
    public readonly key = signal('A');
    public readonly accepted = vi.fn();
    public readonly rejected = vi.fn();
}

async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const button = hostElement(fixture).querySelector('button');

    if (button === null) throw new Error('Missing button.');

    return {
        host,
        button,
        pointer: (type: string, pointerType = 'mouse', pointerId = 1): void => {
            button.dispatchEvent(new PointerEvent(type, { pointerType, pointerId, detail: 1 }));
        },
        change: async (key: string) => {
            host.key.set(key);
            await fixture.whenStable();
        },
    };
}

describe('GuardedClick', () => {
    it.each(['before press', 'during press'])(
        'ALARM-1: invalidates the gesture when the same button changes action %s',
        async (when) => {
            const { host, pointer, change } = await render();
            pointer('pointermove');
            if (when === 'during press') pointer('pointerdown');
            await change('B');
            if (when === 'before press') pointer('pointerdown');
            pointer('click');
            expect(host.rejected).toHaveBeenCalledTimes(1);
            expect(host.accepted).not.toHaveBeenCalled();

            pointer('pointermove');
            pointer('pointerdown');
            pointer('click');
            expect(host.accepted).toHaveBeenCalledTimes(1);
        },
    );

    it('does not restore a touch when the original key returns', async () => {
        const { host, pointer, change } = await render();
        pointer('pointerdown', 'touch');
        await change('B');
        await change('A');
        pointer('click', 'touch');
        expect(host.accepted).not.toHaveBeenCalled();
    });

    it('accepts a touch after lift without mouse movement', async () => {
        const { host, pointer } = await render();
        pointer('pointerdown', 'touch');
        pointer('pointerleave', 'touch');
        pointer('click', 'touch');
        expect(host.accepted).toHaveBeenCalledTimes(1);
    });

    it('rejects a cancelled press and a different pointer', async () => {
        const { host, pointer } = await render();
        pointer('pointerdown', 'pen');
        pointer('pointercancel', 'pen');
        pointer('click', 'pen');
        pointer('pointerdown', 'pen');
        pointer('click', 'pen', 2);
        expect(host.rejected).toHaveBeenCalledTimes(2);
        expect(host.accepted).not.toHaveBeenCalled();
    });

    it('cancels Space after a key change even if the original action returns', async () => {
        const { host, button, change } = await render();
        const space = (type: string, repeat = false) =>
            button.dispatchEvent(new KeyboardEvent(type, { key: ' ', repeat, cancelable: true }));

        space('keydown');
        await change('B');
        await change('A');
        space('keydown', true);
        expect(space('keyup')).toBe(false);
        expect(host.rejected).toHaveBeenCalledTimes(1);

        space('keydown');
        expect(space('keyup')).toBe(true);
    });

    it('CMD-2: suppresses Enter auto-repeat and accepts a new press', async () => {
        const { button } = await render();
        const enter = (repeat: boolean) =>
            button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat, cancelable: true }));

        expect(enter(false)).toBe(true);
        expect(enter(true)).toBe(false);
        expect(enter(false)).toBe(true);
    });

    it('allows activation without a pointer', async () => {
        const { host, button } = await render();
        button.click();
        expect(host.accepted).toHaveBeenCalledTimes(1);
    });
});
