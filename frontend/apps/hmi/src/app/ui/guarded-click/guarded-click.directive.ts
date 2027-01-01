import { Directive, input, output, type OnChanges } from '@angular/core';

/** ALARM-1: the key identifies the action even when a view reuses the button. */
@Directive({
    selector: 'button[hmiGuardedClick]',
    host: {
        '(pointermove)': 'point($event)',
        '(pointerdown)': 'press($event)',
        '(pointerleave)': 'leave($event)',
        '(pointercancel)': 'reset()',
        '(keydown)': 'keyDown($event)',
        '(keyup)': 'releaseSpace($event)',
        '(blur)': 'space = "idle"',
        '(click)': 'activate($event)',
    },
})
export class GuardedClick implements OnChanges {
    public readonly hmiGuardedClick = input.required<string>();
    public readonly guardedClick = output();
    public readonly clickRejected = output();

    protected space: 'idle' | 'pressed' | 'cancelled' = 'idle';
    private pointed = false;
    private pressedBy: number | null = null;

    public ngOnChanges(): void {
        this.reset();
        if (this.space === 'pressed') this.space = 'cancelled';
    }

    protected keyDown(event: KeyboardEvent): void {
        // CMD-2: a held Enter can repeat after the first command finishes and reverses the action.
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
        if (event.key === ' ' && !event.repeat) this.space = 'pressed';
    }

    protected releaseSpace(event: KeyboardEvent): void {
        if (event.key !== ' ') return;
        // Native buttons activate on Space release. A reused button may now mean the opposite.
        if (this.space === 'cancelled') {
            event.preventDefault();
            this.clickRejected.emit();
        }
        this.space = 'idle';
    }

    protected reset(): void {
        this.pointed = false;
        this.pressedBy = null;
    }

    protected point(event: PointerEvent): void {
        // Layout can put a different button under a stationary mouse.
        if (event.pointerType === 'mouse' && event.buttons === 0) this.pointed = true;
    }

    protected leave(event: PointerEvent): void {
        // Touch can leave on lift before click.
        if (event.pointerType === 'mouse') this.reset();
    }

    protected press(event: PointerEvent): void {
        this.pressedBy = event.pointerType === 'mouse' && !this.pointed ? null : event.pointerId;
    }

    protected activate(event: MouseEvent): void {
        const pressedBy = this.pressedBy;
        this.pressedBy = null;
        const pointer = event instanceof PointerEvent && event.pointerType !== '';
        const fromPointer = pointer || event.detail !== 0;
        const matches = pressedBy !== null && (!pointer || pressedBy === event.pointerId);

        if (fromPointer && !matches) {
            event.preventDefault();
            this.clickRejected.emit();

            return;
        }
        this.guardedClick.emit();
    }
}
