import { Subject } from 'rxjs';

import { busyKeys } from './busy-keys';

function setUp() {
    const busy = busyKeys();
    const start = (key: string) => {
        const answer = new Subject<void>();
        const subscription = answer.pipe(busy.track(key)).subscribe({ error: () => undefined });

        return { answer, subscription };
    };

    return { busy, start };
}

describe('busyKeys', () => {
    it('a key is busy from its subscription, not from its making', () => {
        const { busy } = setUp();
        const command = new Subject<void>().pipe(busy.track('WTG01'));
        expect(busy.any()).toBe(false);

        command.subscribe();

        expect(busy.has('WTG01')).toBe(true);
        expect(busy.has('WTG02')).toBe(false);
    });

    it.each([
        [
            'an answer',
            ({ answer }: ReturnType<ReturnType<typeof setUp>['start']>) => {
                answer.complete();
            },
        ],
        [
            'a failure',
            ({ answer }: ReturnType<ReturnType<typeof setUp>['start']>) => {
                answer.error(new Error('502'));
            },
        ],
        [
            'a cancel',
            ({ subscription }: ReturnType<ReturnType<typeof setUp>['start']>) => {
                subscription.unsubscribe();
            },
        ],
    ])('ends with %s', (_name, end) => {
        const { busy, start } = setUp();
        const command = start('WTG01');

        end(command);

        expect(busy.has('WTG01')).toBe(false);
        expect(busy.any()).toBe(false);
    });

    it('does not compile with a key outside the known words', () => {
        const busy = busyKeys<'login' | 'logout'>();

        // @ts-expect-error a typing mistake
        expect(busy.has('logn')).toBe(false);
    });

    it('two requests with one key: it is busy until both end', () => {
        const { busy, start } = setUp();
        const first = start('WTG01');
        const second = start('WTG01');

        first.answer.complete();
        expect(busy.has('WTG01')).toBe(true);

        second.answer.complete();
        expect(busy.has('WTG01')).toBe(false);
    });
});
