// Snapshot + sequence + deltas (ADR-0006): the client's half of general interrogation followed by spontaneous
// transmission. Pure: it never loads anything, it says when a snapshot is needed; domain/telemetry does the I/O.
import type { TagValue } from '../model/tag';
import type { TagDelta, TagSnapshot } from '../model/tag-messages';

/**
 * Where the client is in the protocol.
 * - `buffering`: subscribed to changes, waiting for a snapshot; changes are kept until it comes (ADR-0006, step 1).
 * - `synced`: the tags as of `sequence`; every change is applied as it comes (step 3).
 */
export type TelemetrySync =
    | { readonly phase: 'buffering'; readonly buffer: readonly TagDelta[] }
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
 * Takes a batch of changes in the order they arrived; a batch of one is the normal case in stage 0.
 *
 * While buffering, the changes are kept. While synced, a change at or below the current sequence is a duplicate and is
 * dropped; the next sequence is applied; a later one means changes were lost, so the client starts over and requests
 * a snapshot. Sequences are consecutive on one connection: the server raises the sequence by one per change and sends
 * every change to every client (ADR-0006, Deviations 2026-12-14; TelemetryBroadcaster).
 *
 * Design: a batch, not a single change — coalescing per frame on the client or batched hub messages later change only
 * the caller (`docs/open-questions.md`, live data at scale).
 */
export function receiveDeltas(state: TelemetrySync, deltas: readonly TagDelta[]): SyncStep {
    if (state.phase === 'buffering') {
        return { state: { phase: 'buffering', buffer: [...state.buffer, ...deltas] }, requestSnapshot: false };
    }

    const applied = applyInOrder(state.sequence, state.tags, deltas);

    if (applied === 'gap') {
        return { state: startSync(), requestSnapshot: true };
    }
    if (applied.tags === state.tags) {
        return { state, requestSnapshot: false }; // only duplicates: the same state, so nothing re-renders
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

/** Applies consecutive changes after `sequence`; drops older ones; reports a gap instead of skipping it. */
function applyInOrder(
    sequence: number,
    tags: ReadonlyMap<string, TagValue>,
    deltas: readonly TagDelta[],
): Applied | 'gap' {
    let current = sequence;
    let next: Map<string, TagValue> | null = null; // copied on the first change only: the old map stays unchanged

    for (const delta of deltas) {
        if (delta.sequence <= current) {
            continue;
        }
        if (delta.sequence !== current + 1) {
            return 'gap';
        }
        next ??= new Map(tags);
        next.set(delta.tag.name, delta.tag); // a tag the snapshot did not have is added: the server's tag list may grow
        current = delta.sequence;
    }

    return { sequence: current, tags: next ?? tags };
}
