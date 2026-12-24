import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
    selector: 'hmi-clock',
    imports: [DatePipe],
    template: `<time [attr.datetime]="now().toISOString()" [title]="now() | date: 'd MMMM y, zzzz'">{{
        now() | date: 'HH:mm:ss'
    }}</time>`,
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
