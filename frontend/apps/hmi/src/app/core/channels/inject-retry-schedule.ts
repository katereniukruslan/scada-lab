import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { PageActivity } from '../browser';
import { CHANNEL_CONFIG } from './channel.config';
import { RetrySchedule } from './retry-schedule';

export function injectRetrySchedule(): (attempt: () => void) => RetrySchedule {
    const page = inject(PageActivity);
    const { retry, requestTimeoutMs } = inject(CHANNEL_CONFIG);
    const destroyRef = inject(DestroyRef);

    return (attempt) => {
        const schedule = new RetrySchedule(attempt, retry, () => !page.isHidden(), requestTimeoutMs);

        page.wakeUps.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => {
            schedule.now();
        });
        destroyRef.onDestroy(() => {
            schedule.stop();
        });

        return schedule;
    };
}
