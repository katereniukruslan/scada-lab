import type { DataQuality } from '@scadalab/domain/telemetry';
import type { ValueState } from '../../ui';

/**
 * What the operator sees for a data quality (ADR-0002): Good is reliable, Uncertain (e.g. a frozen heartbeat)
 * is questionable, Bad (e.g. a lost connection) is unreliable.
 * Design: the bridge between the domain and ui lives in pattern, so neither of them knows the other (ADR-0014).
 */
export function toValueState(quality: DataQuality): ValueState {
  switch (quality) {
    case 'Good':
      return 'reliable';
    case 'Uncertain':
      return 'questionable';
    case 'Bad':
      return 'unreliable';
  }
}
