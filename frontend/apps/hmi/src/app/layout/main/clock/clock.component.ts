import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { workstationTime } from '../../../core/time';
import { TIME_DISPLAY, Timestamp, type TimeDisplay } from '../../../ui';

@Component({
    selector: 'hmi-clock',
    imports: [Timestamp],
    template: `<hmi-timestamp [time]="now()" />`,
    styleUrl: './clock.style.css',
    providers: [{ provide: TIME_DISPLAY, useFactory: (): TimeDisplay => workstationTime() }], // the clock on the wall (ADR-0023)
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
