import { wakeUps } from './wake-ups';

describe('wakeUps', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('tells that the network is back and that the page is shown, not that it is hidden', () => {
        const visibility = vi.spyOn(document, 'visibilityState', 'get');
        const awake = vi.fn();
        const subscription = wakeUps(document).subscribe(awake);

        visibility.mockReturnValue('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        expect(awake).not.toHaveBeenCalled();

        visibility.mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('online'));
        expect(awake).toHaveBeenCalledTimes(2);

        subscription.unsubscribe();
        window.dispatchEvent(new Event('online'));
        expect(awake).toHaveBeenCalledTimes(2);
    });
});
