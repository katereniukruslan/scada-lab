import { CHANNEL_STATES, type ChannelState } from './channel-state';

export function worstOf(states: readonly ChannelState[]): ChannelState | null {
    let worst: ChannelState | null = null;

    for (const state of states) {
        if (worst === null || CHANNEL_STATES.indexOf(state) > CHANNEL_STATES.indexOf(worst)) {
            worst = state;
        }
    }

    return worst;
}
