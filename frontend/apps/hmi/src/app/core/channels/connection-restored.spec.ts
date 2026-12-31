import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideFake } from '../../../testing';
import { provideChannels } from './channels.provider';
import { CONNECTION_RESTORED } from './connection-restored';
import type { ChannelState } from './model/channel-state';
import { ConnectionStore } from './state/connection.store';

function setUp(first: ChannelState | null) {
    const state = signal(first);
    const restored = vi.fn();
    TestBed.configureTestingModule({
        providers: [provideChannels(), provideFake(ConnectionStore, { state })],
    });
    TestBed.inject(CONNECTION_RESTORED).subscribe(restored);
    TestBed.tick();

    return {
        restored,
        become: (next: ChannelState) => {
            state.set(next);
            TestBed.tick();
        },
    };
}

describe('CONNECTION_RESTORED', () => {
    it('tells when the connection comes up, each time', () => {
        const { restored, become } = setUp('connecting');

        become('connected');
        expect(restored).toHaveBeenCalledTimes(1);
        become('disconnected');
        become('connecting');
        expect(restored).toHaveBeenCalledTimes(1);
        become('connected');

        expect(restored).toHaveBeenCalledTimes(2);
    });

    it('is silent while the connection stays up', () => {
        const { restored } = setUp('connected');

        expect(restored).not.toHaveBeenCalled();
    });
});
