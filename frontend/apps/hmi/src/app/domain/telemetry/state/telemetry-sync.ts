// Snapshot + sequence + deltas (ADR-0006): the client's half of general interrogation followed by spontaneous
// transmission. Pure: it never loads anything, it says when a snapshot is needed; domain/telemetry does the I/O.
import type { TagChanges, TagSnapshot, TagValue } from '../model/tag';

/**
 * Where the client is in the protocol.
 * - `buffering`: subscribed to changes, waiting for a snapshot; changes are kept until it comes (ADR-0006, step 1).
 * - `synced`: the tags as of `sequence`; every change is applied as it comes (step 3).
 */
export type TelemetrySync =
    | { readonly phase: 'buffering'; readonly buffer: readonly TagChanges[] }
    | { readonly phase: 'synced'; readonly sequence: number; readonly tags: ReadonlyMap<string, TagValue> };

/** The next state, and whether the caller must now request a snapshot. */
export interface SyncStep {
    readonly state: TelemetrySync;
    readonly requestSnapshot: boolean;
}

/**
 * The state right after (re)connecting: nothing known, changes buffered. The caller requests a snapshot
 * (ADR-0006, steps 1–2 and 4: a reconnect starts over, because changes during the break are lost).
 */
export function startSync(): Extract<TelemetrySync, { phase: 'buffering' }> {
    return { phase: 'buffering', buffer: [] };
}

/**
 * Takes one message of the hub. While buffering, it is kept. While synced, a message at or below the current sequence
 * is a duplicate and is dropped; one that starts at or before the current sequence is applied; one that starts later
 * means changes were lost, so the client starts over and requests a snapshot.
 */
export function receiveChanges(state: TelemetrySync, message: TagChanges): SyncStep {
    if (state.phase === 'buffering') {
        return { state: { phase: 'buffering', buffer: [...state.buffer, message] }, requestSnapshot: false };
    }
    if (message.sequence <= state.sequence) {
        return { state, requestSnapshot: false }; // the same state, so nothing re-renders
    }

    const applied = applyInOrder(state.sequence, state.tags, [message]);

    if (applied === 'gap') {
        return { state: startSync(), requestSnapshot: true };
    }

    return { state: { phase: 'synced', ...applied }, requestSnapshot: false };
}

/**
 * Takes the snapshot requested after `startSync` or a gap.
 *
 * While buffering, the snapshot becomes the state and the buffered changes newer than it are applied on top; older
 * ones are already in the snapshot and are dropped (ADR-0006, step 3). If the buffer does not continue the snapshot,
 * changes were lost and another snapshot is requested. While synced, a snapshot is not expected (it may be a late
 * answer to an earlier request): a newer one replaces the state, an older or equal one is ignored.
 */
export function receiveSnapshot(state: TelemetrySync, snapshot: TagSnapshot): SyncStep {
    const tags = new Map(snapshot.tags.map((tag): [string, TagValue] => [tag.name, tag]));

    if (state.phase === 'synced') {
        return snapshot.sequence > state.sequence
            ? { state: { phase: 'synced', sequence: snapshot.sequence, tags }, requestSnapshot: false }
            : { state, requestSnapshot: false };
    }

    const applied = applyInOrder(snapshot.sequence, tags, state.buffer);

    if (applied === 'gap') {
        return { state: startSync(), requestSnapshot: true };
    }

    return { state: { phase: 'synced', ...applied }, requestSnapshot: false };
}

interface Applied {
    readonly sequence: number;
    readonly tags: ReadonlyMap<string, TagValue>;
}

/**
 * Applies messages after `sequence`; drops older ones; reports a gap instead of skipping it. A message may overlap the
 * state, when the snapshot was taken inside the server's window: its values are absolute, so applying them is safe.
 */
function applyInOrder(
    sequence: number,
    tags: ReadonlyMap<string, TagValue>,
    messages: readonly TagChanges[],
): Applied | 'gap' {
    let current = sequence;
    const next = new Map(tags);

    for (const message of messages) {
        if (message.sequence <= current) {
            continue;
        }
        if (message.previous > current) {
            return 'gap';
        }
        for (const tag of message.changes) {
            next.set(tag.name, tag); // a tag the snapshot did not have is added: the server's tag list may grow
        }
        current = message.sequence;
    }

    return { sequence: current, tags: next };
}
