import { TestBed } from '@angular/core/testing';

import { provideChannels } from '../channels.provider';
import { ChannelRegistry } from '../state/channel-registry';

function openChannel(answer: () => Promise<Response>) {
    const request = vi.fn(answer);
    vi.stubGlobal('fetch', request);
    TestBed.configureTestingModule({ providers: [provideChannels()] });

    return { request, channel: TestBed.inject(ChannelRegistry).open('http://scada/hubs/telemetry') };
}

describe('SignalRChannels (ADR-0025)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'error').mockReturnValue();
        vi.spyOn(console, 'warn').mockReturnValue();
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('gives up an attempt that gets no answer at all and starts a new one', async () => {
        const { request, channel } = openChannel(() => new Promise(() => undefined)); // not even an abort ends it

        await vi.advanceTimersByTimeAsync(4_900);
        expect(channel.state()).toBe('connecting');

        await vi.advanceTimersByTimeAsync(200);
        expect(channel.state()).toBe('disconnected');
        expect(request).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(10_000);
        expect(request).toHaveBeenCalledTimes(2);
    });

    it('tries again at once when the network is back, instead of waiting for the slow retry', async () => {
        const { request, channel } = openChannel(() => Promise.reject(new TypeError('Failed to fetch')));
        await vi.advanceTimersByTimeAsync(100);
        expect(channel.state()).toBe('disconnected');
        const before = request.mock.calls.length;

        window.dispatchEvent(new Event('online'));
        window.dispatchEvent(new Event('online')); // the second one finds an attempt under way
        await vi.advanceTimersByTimeAsync(100);

        expect(request.mock.calls.length).toBe(before + 1);
    });
});
