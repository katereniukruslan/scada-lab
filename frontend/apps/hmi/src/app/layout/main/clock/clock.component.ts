import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { NOW } from '../../../core/time';
import { Timestamp } from '../../../ui';

@Component({
    selector: 'hmi-clock',
    imports: [Timestamp],
    template: `<hmi-timestamp [time]="now()" />`,
    styleUrl: './clock.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Clock {
    private readonly present = inject(NOW);

    protected readonly now = signal(this.present());

    public constructor() {
        const timer = setInterval(() => {
            this.now.set(this.present());
        }, 1000);

        inject(DestroyRef).onDestroy(() => {
            clearInterval(timer);
        });
    }
}
