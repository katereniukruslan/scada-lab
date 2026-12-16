import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { UtcTime } from '../../../ui';

@Component({
    selector: 'hmi-utc-clock',
    imports: [UtcTime],
    template: `<hmi-utc-time [time]="now()" zone />`,
    styleUrl: './utc-clock.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtcClock {
    protected readonly now = signal(new Date());

    public constructor() {
        const timer = setInterval(() => {
            this.now.set(new Date());
        }, 1000);

        inject(DestroyRef).onDestroy(() => {
            clearInterval(timer);
        });
    }
}
