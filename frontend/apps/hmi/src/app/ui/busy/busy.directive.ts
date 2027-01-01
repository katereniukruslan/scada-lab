import { DestroyRef, Directive, ElementRef, inject, input, Renderer2 } from '@angular/core';

@Directive({
    selector: 'button[hmiBusy]',
    host: { '[attr.aria-disabled]': 'hmiBusy() || null' },
})
export class Busy {
    public readonly hmiBusy = input.required<boolean>();

    public constructor() {
        const button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
        // In the capture phase, so before every (click) of the template.
        const stopListening = inject(Renderer2).listen(
            button,
            'click',
            (event: Event) => {
                if (!this.hmiBusy()) return;
                event.preventDefault();
                event.stopImmediatePropagation();
            },
            { capture: true },
        );

        inject(DestroyRef).onDestroy(stopListening);
    }
}
