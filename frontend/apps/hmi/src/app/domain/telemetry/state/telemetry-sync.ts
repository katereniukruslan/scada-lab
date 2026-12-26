import type { TagChanges, TagSnapshot, TagValue } from '../model/tag';

export type TelemetrySync =
    | { readonly phase: 'buffering'; readonly buffer: readonly TagChanges[] }
    | { readonly phase: 'synced'; readonly sequence: number; readonly tags: ReadonlyMap<string, TagValue> };

export interface SyncStep {
    readonly state: TelemetrySync;
    readonly requestSnapshot: boolean;
}

export function startSync(): Extract<TelemetrySync, { phase: 'buffering' }> {
    return { phase: 'buffering', buffer: [] };
}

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
            next.set(tag.name, tag);
        }
        current = message.sequence;
    }

    return { sequence: current, tags: next };
}
