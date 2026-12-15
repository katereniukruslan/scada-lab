import { CHANNEL_STATES, type ChannelState } from '../realtime';

export const SCADA_LINK_STATES = CHANNEL_STATES;

export type ScadaLinkState = ChannelState;

export function worstOf(states: readonly ChannelState[]): ScadaLinkState | null {
  let worst: ScadaLinkState | null = null;

  for (const state of states) {
    if (worst === null || SCADA_LINK_STATES.indexOf(state) > SCADA_LINK_STATES.indexOf(worst)) {
      worst = state;
    }
  }

  return worst;
}
