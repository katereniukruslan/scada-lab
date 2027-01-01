import { catchError, defer, EMPTY, timeout, type Observable } from 'rxjs';

import { isRetryable } from '../errors';
import { retryDelayMs, type RetryLimits } from './retry-delay';

export class RetrySchedule {
    private readonly attempt: () => void;
    private readonly limits: RetryLimits;
    private readonly mayTry: () => boolean;
    private readonly requestTimeoutMs: number;

    private failures = 0;
    private waiting = false;
    private stopped = false;
    private pause: ReturnType<typeof setTimeout> | undefined;

    public constructor(attempt: () => void, limits: RetryLimits, mayTry: () => boolean, requestTimeoutMs: number) {
        this.attempt = attempt;
        this.limits = limits;
        this.mayTry = mayTry;
        this.requestTimeoutMs = requestTimeoutMs;
    }

    public request<TData>(
        ask: () => Observable<TData>,
        onError: (error: unknown) => void,
        mayPass: (error: unknown) => boolean = isRetryable,
    ): Observable<TData> {
        return defer(ask).pipe(
            timeout({ first: this.requestTimeoutMs }),
            catchError((error: unknown) => {
                onError(error);
                if (mayPass(error)) this.failed();

                return EMPTY;
            }),
        );
    }

    /** Repeated notifications of the same outage must not postpone the next attempt. */
    public scheduleIfIdle(): void {
        if (!this.waiting) this.failed();
    }

    public failed(): void {
        if (this.stopped) return;
        clearTimeout(this.pause);
        this.waiting = true;
        this.pause = setTimeout(
            () => {
                if (this.mayTry()) this.start();
            },

            retryDelayMs(this.failures++, this.limits, Math.random()),
        );
    }

    public recovered(): void {
        this.failures = 0;
        this.waiting = false;
        clearTimeout(this.pause);
    }

    public now(): void {
        if (!this.waiting) return;
        this.failures = 0;
        this.start();
    }

    public stop(): void {
        this.stopped = true;
        this.waiting = false;
        clearTimeout(this.pause);
    }

    private start(): void {
        clearTimeout(this.pause);
        this.waiting = false;
        this.attempt();
    }
}
