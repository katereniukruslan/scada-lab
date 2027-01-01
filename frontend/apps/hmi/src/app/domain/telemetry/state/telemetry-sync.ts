import { tagsByName, type KnownTags, type TagChanges, type TagsByName, type TagSnapshot } from '../model/tag';

export type TelemetrySync =
    | { readonly phase: 'buffering'; readonly buffer: readonly TagChanges[] }
    | ({ readonly phase: 'synced' } & KnownTags);

export interface SyncStep {
    readonly state: TelemetrySync;
    readonly requestSnapshot: boolean;
}

function start(): Extract<TelemetrySync, { phase: 'buffering' }> {
    return { phase: 'buffering', buffer: [] };
}

function receiveChanges(state: TelemetrySync, message: TagChanges): SyncStep {
    if (state.phase === 'buffering') {
        return { state: { phase: 'buffering', buffer: [...state.buffer, message] }, requestSnapshot: false };
    }
    if (message.sequence <= state.sequence) {
        return { state, requestSnapshot: false };
    }

    const applied = applyInOrder(state.sequence, state.tags, [message]);

    if (applied === 'gap') {
        return { state: start(), requestSnapshot: true };
    }

    return { state: { phase: 'synced', ...applied }, requestSnapshot: false };
}

function receiveSnapshot(state: TelemetrySync, snapshot: TagSnapshot): SyncStep {
    const tags = tagsByName(snapshot.tags);

    if (state.phase === 'synced') {
        return snapshot.sequence > state.sequence
            ? { state: { phase: 'synced', sequence: snapshot.sequence, tags }, requestSnapshot: false }
            : { state, requestSnapshot: false };
    }

    const applied = applyInOrder(snapshot.sequence, tags, state.buffer);

    if (applied === 'gap') {
        return { state: start(), requestSnapshot: true };
    }

    return { state: { phase: 'synced', ...applied }, requestSnapshot: false };
}

function applyInOrder(sequence: number, tags: TagsByName, messages: readonly TagChanges[]): KnownTags | 'gap' {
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

export const TelemetrySync = { start, receiveChanges, receiveSnapshot };
