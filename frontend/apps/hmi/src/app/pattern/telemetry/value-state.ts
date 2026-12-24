import type { DataQuality } from '../../domain/telemetry';
import type { ValueState } from '../../ui';

export const VALUE_STATES: Record<DataQuality, ValueState> = {
    Good: 'reliable',
    Uncertain: 'questionable',
    Bad: 'unreliable',
};
