import { ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input } from '@angular/core';

import { TrendDrawing, type TrendPicture } from './trend-drawing';

/**
 * The drawn part of the trend chart. Import it only for a `@defer` block: any other import brings uPlot into the startup
 * bundle, where `ui/` is.
 */
@Component({
    selector: 'hmi-trend-canvas',
    template: '',
    styleUrl: './trend-canvas.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 'aria-hidden': 'true' },
})
export class TrendCanvas {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

    public readonly picture = input.required<TrendPicture>();
    /** The element the plot lies over; the axes go around it. It stays the same. */
    public readonly frame = input.required<HTMLElement>();

    private drawing: TrendDrawing | null = null;

    public constructor() {
        effect(() => {
            this.drawing ??= new TrendDrawing(this.host.nativeElement, this.frame());
            this.drawing.show(this.picture());
        });

        inject(DestroyRef).onDestroy(() => this.drawing?.destroy());
    }
}
