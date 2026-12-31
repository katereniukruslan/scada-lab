import { afterEveryRender, Directive, DOCUMENT, ElementRef, inject } from '@angular/core';

/** When the focused element inside goes away, the focus comes here: it is not lost, and not on another button. */
@Directive({
    selector: '[hmiKeepFocus]',
    host: { tabindex: '-1', '(focusin)': 'entered($event)', '(focusout)': 'left()' },
})
export class KeepFocus {
    private focused: Node | null = null;

    public constructor() {
        const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        const document = inject(DOCUMENT);

        afterEveryRender({
            write: () => {
                if (this.focused === null || this.focused.isConnected) return;

                this.focused = null;
                if (document.activeElement === document.body) host.focus({ preventScroll: true });
            },
        });
    }

    protected entered({ target }: Event): void {
        this.focused = target instanceof Node ? target : null;
    }

    protected left(): void {
        const before = this.focused;

        // Some browsers send focusout also for an element that is being removed: a moment later it is known which it was.
        queueMicrotask(() => {
            if (this.focused === before && before?.isConnected === true) this.focused = null;
        });
    }
}
