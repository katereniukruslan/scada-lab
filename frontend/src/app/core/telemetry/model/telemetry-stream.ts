// What the live data stream delivers: snapshot + sequence + deltas (ADR-0006).
// Step F2c adds the TelemetryStream interface and its InjectionToken here.
import type { TagValue } from './tag';

/** One change of one tag. `sequence` numbers data changes; it is not a contract version (ADR-0018). */
export interface TagDelta {
    readonly sequence: number;
    readonly tag: TagValue;
}

/** All tags at one moment; deltas with a greater sequence apply on top of it (ADR-0006). */
export interface TagSnapshot {
    readonly sequence: number;
    readonly tags: readonly TagValue[];
}
