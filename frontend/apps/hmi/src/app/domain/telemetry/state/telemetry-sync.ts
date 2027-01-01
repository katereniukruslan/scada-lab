import { tagsByName, type KnownTags, type TagChanges, type TagsByName, type TagSnapshot } from '../model/tag';

// LIVE-4: allow bursts beyond the 50 server windows in one 5 s request (ADR-0038).
const MAX_MESSAGES = 128;
const MAX_CHANGES = 10_000;

export type TelemetrySync =
    | { readonly phase: 'buffering'; readonly buffer: readonly TagChanges[]; readonly changeCount: number }
    | ({ readonly phase: 'synced' } & KnownTags);

export interface SyncStep {
    readonly state: TelemetrySync;
    readonly snapshot: 'none' | 'now' | 'retry';
}

function start(): Extract<TelemetrySync, { phase: 'buffering' }> {
    return { phase: 'buffering', buffer: [], changeCount: 0 };
}

function receiveChanges(state: TelemetrySync, message: TagChanges): SyncStep {
    if (state.phase === 'buffering') {
        const changeCount = state.changeCount + message.changes.length;

        if (state.buffer.length >= MAX_MESSAGES || changeCount > MAX_CHANGES) {
            return { state: start(), snapshot: 'retry' };
        }

        return { state: { phase: 'buffering', buffer: [...state.buffer, message], changeCount }, snapshot: 'none' };
    }
    if (message.sequence <= state.sequence) {
        return { state, snapshot: 'none' };
    }

    const applied = applyInOrder(state.sequence, state.tags, [message]);

    if (applied === 'gap') {
        return { state: start(), snapshot: 'now' };
    }

    return { state: { phase: 'synced', ...applied }, snapshot: 'none' };
}

function receiveSnapshot(state: TelemetrySync, snapshot: TagSnapshot): SyncStep {
    const tags = tagsByName(snapshot.tags);

    if (state.phase === 'synced') {
        return snapshot.sequence > state.sequence
            ? { state: { phase: 'synced', sequence: snapshot.sequence, tags }, snapshot: 'none' }
            : { state, snapshot: 'none' };
    }

    const applied = applyInOrder(snapshot.sequence, tags, state.buffer);

    if (applied === 'gap') {
        return { state: start(), snapshot: 'now' };
    }

    return { state: { phase: 'synced', ...applied }, snapshot: 'none' };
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
