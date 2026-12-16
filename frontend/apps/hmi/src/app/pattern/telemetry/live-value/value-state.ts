import type { DataQuality } from '../../../domain/telemetry';
import type { ValueState } from '../../../ui';

const VALUE_STATES: Record<DataQuality, ValueState> = {
    Good: 'reliable',
    Uncertain: 'questionable',
    Bad: 'unreliable',
};

export function toValueState(quality: DataQuality): ValueState {
    return VALUE_STATES[quality];
}
