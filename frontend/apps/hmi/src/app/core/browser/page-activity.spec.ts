import { TestBed } from '@angular/core/testing';

import { PageActivity } from './page-activity';

function setUp() {
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    const page = TestBed.inject(PageActivity);
    const awake = vi.fn();
    const subscription = page.wakeUps.subscribe(awake);
    onTestFinished(() => {
        subscription.unsubscribe();
    });
    const turn = (state: DocumentVisibilityState) => {
        visibility.mockReturnValue(state);
        document.dispatchEvent(new Event('visibilitychange'));
    };

    return { page, awake, subscription, turn };
}

describe('PageActivity', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('wakes up when the page is shown, not when it is hidden', () => {
        const { page, awake, turn } = setUp();

        turn('hidden');
        expect(page.isHidden()).toBe(true);
        expect(awake).not.toHaveBeenCalled();

        turn('visible');
        expect(page.isHidden()).toBe(false);
        expect(awake).toHaveBeenCalledTimes(1);
    });

    it('wakes up on the "online" event of the browser', () => {
        const { awake } = setUp();

        window.dispatchEvent(new Event('online'));

        expect(awake).toHaveBeenCalledTimes(1);
    });

    it('stops listening with the subscription', () => {
        const { awake, subscription, turn } = setUp();

        subscription.unsubscribe();
        turn('visible');
        window.dispatchEvent(new Event('online'));

        expect(awake).not.toHaveBeenCalled();
    });
});
