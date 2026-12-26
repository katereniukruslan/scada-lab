import { retryDelayMs, type RetryLimits } from './model/retry-delay';

export class RetrySchedule {
    private readonly attempt: () => void;
    private readonly limits: RetryLimits;
    private readonly mayTry: () => boolean;

    private failures = 0;
    private waiting = false;
    private stopped = false;
    private pause: ReturnType<typeof setTimeout> | undefined;

    public constructor(attempt: () => void, limits: RetryLimits, mayTry: () => boolean) {
        this.attempt = attempt;
        this.limits = limits;
        this.mayTry = mayTry;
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
