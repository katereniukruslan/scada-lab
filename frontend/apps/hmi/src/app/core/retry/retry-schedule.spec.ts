import { HttpErrorResponse } from '@angular/common/http';

import { NEVER, throwError, TimeoutError } from 'rxjs';

import { RetrySchedule } from './retry-schedule';

function setUp(mayTry = () => true) {
    const attempt = vi.fn();
    const schedule = new RetrySchedule(attempt, { firstMs: 1_000, maxMs: 4_000 }, mayTry, 5_000);
    onTestFinished(() => {
        schedule.stop();
    });

    const pause = (): number => {
        const [failedAt, before] = [Date.now(), attempt.mock.calls.length];
        schedule.failed();
        while (attempt.mock.calls.length === before) vi.advanceTimersByTime(500);

        return Date.now() - failedAt;
    };

    return { attempt, schedule, pause };
}

describe('RetrySchedule (ADR-0025)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(Math, 'random').mockReturnValue(1);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('keeps the first deadline and counts a burst of notifications as one failure', () => {
        const { schedule, attempt, pause } = setUp();
        schedule.scheduleIfIdle();
        vi.advanceTimersByTime(900);
        schedule.scheduleIfIdle();
        vi.advanceTimersByTime(100);
        expect(attempt).toHaveBeenCalledTimes(1);
        expect(pause()).toBe(2_000);
    });

    it('waits longer after every failure, up to the cap, and from the start after a recovery', () => {
        const { schedule, pause } = setUp();

        expect([pause(), pause(), pause(), pause()]).toEqual([1_000, 2_000, 4_000, 4_000]);

        schedule.recovered();

        expect(pause()).toBe(1_000);
    });

    it('attempts at once when asked, once, and only while it waits', () => {
        const { attempt, schedule } = setUp();
        schedule.now();
        expect(attempt).not.toHaveBeenCalled();

        schedule.failed();
        schedule.now();
        schedule.now();
        vi.advanceTimersByTime(60_000);

        expect(attempt).toHaveBeenCalledTimes(1);
    });

    it('keeps waiting after the pause when it may not try, until it is asked', () => {
        const { attempt, schedule } = setUp(() => false);
        schedule.failed();
        vi.advanceTimersByTime(60_000);
        expect(attempt).not.toHaveBeenCalled();

        schedule.now();

        expect(attempt).toHaveBeenCalledTimes(1);
    });

    it('drops a planned attempt after a recovery', () => {
        const { attempt, schedule } = setUp();
        schedule.failed();

        schedule.recovered();
        vi.advanceTimersByTime(60_000);

        expect(attempt).not.toHaveBeenCalled();
    });

    it('makes no attempt after it was stopped', () => {
        const { attempt, schedule } = setUp();
        schedule.failed();

        schedule.stop();
        schedule.failed();
        schedule.now();
        vi.advanceTimersByTime(60_000);

        expect(attempt).not.toHaveBeenCalled();
    });

    it('gives up a request the server does not answer, says why and plans the next', () => {
        const { attempt, schedule } = setUp();
        const onError = vi.fn();
        schedule.request(() => NEVER, onError).subscribe();

        vi.advanceTimersByTime(4_999);
        expect(onError).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(TimeoutError));

        vi.advanceTimersByTime(1_000);
        expect(attempt).toHaveBeenCalledTimes(1);
    });

    it('does not repeat a request that meets a bug of the server, unless the caller asks for it', () => {
        const { attempt, schedule } = setUp();
        const broken = () => throwError(() => new HttpErrorResponse({ status: 500 }));

        schedule.request(broken, vi.fn()).subscribe();
        vi.advanceTimersByTime(60_000);
        expect(attempt).not.toHaveBeenCalled();

        schedule.request(broken, vi.fn(), () => true).subscribe();
        vi.advanceTimersByTime(1_000);
        expect(attempt).toHaveBeenCalledTimes(1);
    });
});
