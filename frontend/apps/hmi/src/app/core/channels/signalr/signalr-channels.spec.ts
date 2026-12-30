import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';
import { HubConnection } from '@microsoft/signalr';

import { provideChannels } from '../channels.provider';
import { ChannelRegistry } from '../state/channel-registry';

const refuse = () => Promise.reject(new TypeError('Failed to fetch'));

function openChannel(answer: () => Promise<Response>) {
    const request = vi.fn(answer);
    vi.stubGlobal('fetch', request);
    const reconnectOn = new Subject<void>();
    TestBed.configureTestingModule({ providers: [provideChannels({ reconnectOn: () => reconnectOn })] });

    return { request, reconnectOn, channel: TestBed.inject(ChannelRegistry).open('http://scada/hubs/telemetry') };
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

    it('gives up an attempt that gets no answer at all, and starts another one after a pause', async () => {
        const { request, channel } = openChannel(() => new Promise(() => undefined)); // not even an abort ends it

        await vi.advanceTimersByTimeAsync(4_900);
        expect(channel.state()).toBe('connecting');

        await vi.advanceTimersByTimeAsync(200);
        expect(channel.state()).toBe('disconnected');
        expect(request).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1_000);
        expect(request).toHaveBeenCalledTimes(2);
        expect(channel.state()).toBe('disconnected'); // no flicker with every attempt
    });

    it('never stops trying, with pauses that grow up to 30 s', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(1);
        const { request } = openChannel(refuse);

        // Attempts at 0, 1, 3, 7, 15, 31 and 61 s.
        await vi.advanceTimersByTimeAsync(60_000);
        expect(request).toHaveBeenCalledTimes(6);

        await vi.advanceTimersByTimeAsync(600_000);
        expect(request).toHaveBeenCalledTimes(26);
    });

    it('tries at once when the network is back, and counts the pauses from the start', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(1);
        const { request } = openChannel(refuse);
        await vi.advanceTimersByTimeAsync(20_000); // the next attempt is at 31 s
        expect(request).toHaveBeenCalledTimes(5);

        window.dispatchEvent(new Event('online'));
        window.dispatchEvent(new Event('online')); // the second one finds an attempt under way
        await vi.advanceTimersByTimeAsync(100);
        expect(request).toHaveBeenCalledTimes(6);

        await vi.advanceTimersByTimeAsync(1_000);
        expect(request).toHaveBeenCalledTimes(7);
    });

    it('does not wait for the pause when the operator asks', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(1);
        const { request, channel } = openChannel(refuse);
        await vi.advanceTimersByTimeAsync(20_000);
        const lostSince = channel.lostSince();
        expect(lostSince).not.toBeNull();

        channel.retryNow();
        await vi.advanceTimersByTimeAsync(100);

        expect(request).toHaveBeenCalledTimes(6);
        expect(channel.lostSince()).toBe(lostSince); // a failed attempt is not a new loss
    });

    it('does not try while the page is hidden, and tries at once when it is shown', async () => {
        const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
        const { request } = openChannel(refuse);
        await vi.advanceTimersByTimeAsync(600_000);
        expect(request).toHaveBeenCalledTimes(1);

        visibility.mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(100);

        expect(request).toHaveBeenCalledTimes(2);
    });

    it('closes a WebSocket that does not open: the browser opens the next one only after it', async () => {
        const sockets: HangingSocket[] = [];
        class HangingSocket extends EventTarget {
            public static readonly CONNECTING = 0;
            public static readonly CLOSED = 3;
            public readyState = HangingSocket.CONNECTING;
            public onclose: ((event: Event) => void) | null = null;

            public constructor() {
                super();
                sockets.push(this);
            }

            public close(): void {
                this.readyState = HangingSocket.CLOSED;
                this.onclose?.(new Event('close'));
            }
        }
        vi.stubGlobal('WebSocket', HangingSocket);
        const { request } = openChannel(() =>
            Promise.resolve(
                Response.json({
                    negotiateVersion: 1,
                    connectionId: 'id',
                    connectionToken: 'token',
                    availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text'] }],
                }),
            ),
        );

        await vi.advanceTimersByTimeAsync(4_900);
        expect(sockets.map((socket) => socket.readyState)).toEqual([HangingSocket.CONNECTING]);

        await vi.advanceTimersByTimeAsync(200);
        expect(sockets.map((socket) => socket.readyState)).toEqual([HangingSocket.CLOSED]);
        expect(request).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1_000);
        expect(sockets.map((socket) => socket.readyState)).toEqual([HangingSocket.CLOSED, HangingSocket.CONNECTING]);
    });

    it('stops trying when the application ends', async () => {
        const { request } = openChannel(refuse);
        await vi.advanceTimersByTimeAsync(100);

        TestBed.resetTestingModule();
        await vi.advanceTimersByTimeAsync(60_000);

        expect(request).toHaveBeenCalledTimes(1);
    });

    describe('after a link that was open', () => {
        const starts: number[] = [];
        let drop = (): void => undefined;

        beforeEach(() => {
            vi.spyOn(Math, 'random').mockReturnValue(1);
            starts.length = 0;
            vi.spyOn(HubConnection.prototype, 'start').mockImplementation(() => {
                starts.push(Date.now());

                return Promise.resolve();
            });
            vi.spyOn(HubConnection.prototype, 'onclose').mockImplementation((closed) => {
                drop = closed;
            });
        });

        /** Pauses between the loss of a link that was open for `openMs` and the next attempt, one per loss. */
        async function pauses(openMs: number, losses: number): Promise<readonly number[]> {
            openChannel(refuse);
            const result: number[] = [];

            for (let loss = 0; loss < losses; loss++) {
                await vi.advanceTimersByTimeAsync(openMs);
                const lostAt = Date.now();
                const before = starts.length;
                drop();
                while (starts.length === before) await vi.advanceTimersByTimeAsync(500);
                result.push((starts.at(-1) ?? NaN) - lostAt);
            }

            return result;
        }

        it('closes the open link with the services of the plant, and never tries again', async () => {
            const stop = vi.spyOn(HubConnection.prototype, 'stop').mockResolvedValue();
            openChannel(refuse);
            await vi.advanceTimersByTimeAsync(1_000);
            expect(stop).not.toHaveBeenCalled();
            const attempts = starts.length;

            TestBed.resetTestingModule();
            drop();
            await vi.advanceTimersByTimeAsync(600_000);

            expect(stop).toHaveBeenCalledTimes(1);
            expect(starts).toHaveLength(attempts);
        });

        describe('replaced for the next user', () => {
            beforeEach(() => {
                // The real one reports the end of the link, after a moment.
                vi.spyOn(HubConnection.prototype, 'stop').mockImplementation(() => {
                    const closed = drop;

                    return Promise.resolve().then(() => {
                        closed();
                    });
                });
            });

            it('opens the next link at once, and never says that the link is lost', async () => {
                const { channel, reconnectOn } = openChannel(refuse);
                let links = 0;
                channel.connected.subscribe(() => links++);
                await vi.advanceTimersByTimeAsync(1_000);

                reconnectOn.next();
                expect(channel.state()).toBe('connecting'); // LIVE-1: nothing comes over it yet
                await vi.advanceTimersByTimeAsync(600_000);

                expect(starts).toHaveLength(2);
                expect(links).toBe(2); // the stores ask for a new snapshot
                expect(channel.state()).toBe('connected');
                expect(channel.lostSince()).toBeNull();
            });

            it('does not wait longer after every login', async () => {
                const { reconnectOn } = openChannel(refuse);

                for (let login = 0; login < 5; login++) {
                    await vi.advanceTimersByTimeAsync(500);
                    reconnectOn.next();
                }
                await vi.advanceTimersByTimeAsync(0);
                expect(starts).toHaveLength(6);
                const lostAt = Date.now();

                drop();
                await vi.advanceTimersByTimeAsync(30_000);

                expect((starts[6] ?? NaN) - lostAt).toBe(1_000);
            });

            it('says that the link is lost when the next one does not open', async () => {
                const { channel, reconnectOn } = openChannel(refuse);
                await vi.advanceTimersByTimeAsync(1_000);
                vi.spyOn(HubConnection.prototype, 'start').mockRejectedValueOnce(new Error('refused'));

                reconnectOn.next();
                await vi.advanceTimersByTimeAsync(100);

                expect(channel.state()).toBe('disconnected');
            });

            it('opens one link, not two, when the next attempt was already planned', async () => {
                const { reconnectOn } = openChannel(refuse);
                await vi.advanceTimersByTimeAsync(500);
                drop();

                reconnectOn.next();
                await vi.advanceTimersByTimeAsync(60_000);

                expect(starts).toHaveLength(2);
            });

            it('forgets an attempt that was still under way', async () => {
                let refuseFirst = (): void => undefined;
                vi.spyOn(HubConnection.prototype, 'start').mockReturnValueOnce(
                    new Promise((_, reject) => {
                        refuseFirst = () => {
                            reject(new Error('stopped'));
                        };
                    }),
                );
                const { channel, reconnectOn } = openChannel(refuse);

                reconnectOn.next();
                refuseFirst();
                await vi.advanceTimersByTimeAsync(60_000);

                expect(starts).toHaveLength(1);
                expect(channel.state()).toBe('connected');
            });
        });

        it('starts with the shortest pause again when the link had held', async () => {
            expect(await pauses(10_000, 3)).toEqual([1_000, 1_000, 1_000]);
        });

        it('keeps growing the pause when the server drops every link at once', async () => {
            expect(await pauses(500, 3)).toEqual([1_000, 2_000, 4_000]);
        });
    });
});
