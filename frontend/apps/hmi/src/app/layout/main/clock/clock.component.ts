import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { Timestamp } from '../../../ui';

@Component({
    selector: 'hmi-clock',
    imports: [Timestamp],
    template: `<hmi-timestamp [time]="now()" zone="local" />`,
    styleUrl: './clock.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Clock {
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
