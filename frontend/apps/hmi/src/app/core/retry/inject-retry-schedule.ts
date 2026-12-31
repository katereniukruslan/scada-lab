import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { PageActivity } from '../browser';
import { RetrySchedule } from './retry-schedule';
import { RETRY_CONFIG } from './retry.config';

export function injectRetrySchedule(): (attempt: () => void) => RetrySchedule {
    const page = inject(PageActivity);
    const { requestTimeoutMs, ...limits } = inject(RETRY_CONFIG);
    const destroyRef = inject(DestroyRef);

    return (attempt) => {
        const schedule = new RetrySchedule(attempt, limits, () => !page.isHidden(), requestTimeoutMs);

        page.wakeUps.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => {
            schedule.now();
        });
        destroyRef.onDestroy(() => {
            schedule.stop();
        });

        return schedule;
    };
}
