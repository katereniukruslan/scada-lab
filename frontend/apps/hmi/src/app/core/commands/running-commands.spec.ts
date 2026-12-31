import { Subject } from 'rxjs';

import { runningCommands } from './running-commands';

function setUp() {
    const running = runningCommands();
    const start = (key: string) => {
        const answer = new Subject<void>();
        const subscription = answer.pipe(running.track(key)).subscribe({ error: () => undefined });

        return { answer, subscription };
    };

    return { running, start };
}

describe('runningCommands', () => {
    it('a command runs from its subscription, not from its making', () => {
        const { running } = setUp();
        const command = new Subject<void>().pipe(running.track('WTG01'));
        expect(running.any()).toBe(false);

        command.subscribe();

        expect(running.has('WTG01')).toBe(true);
        expect(running.has('WTG02')).toBe(false);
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
        const { running, start } = setUp();
        const command = start('WTG01');

        end(command);

        expect(running.has('WTG01')).toBe(false);
        expect(running.any()).toBe(false);
    });

    it('two commands with one key: it runs until both end', () => {
        const { running, start } = setUp();
        const first = start('WTG01');
        const second = start('WTG01');

        first.answer.complete();
        expect(running.has('WTG01')).toBe(true);

        second.answer.complete();
        expect(running.has('WTG01')).toBe(false);
    });
});
