import { TagValue, type TagChanges, type TagSnapshot } from '../model/tag';
import { TelemetrySync } from './telemetry-sync';

const AT = new Date('2026-12-30T10:00:00Z');

function tag(name: string, value: number): TagValue {
    return TagValue.of({
        name,
        value,
        unit: 'kW',
        source: 'WTG01',
        quality: 'Good',
        reason: 'None',
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

function delta(sequence: number, name: string, value: number): TagChanges {
    return { previous: sequence - 1, sequence, changes: [tag(name, value)] };
}

const snapshotAt10: TagSnapshot = {
    sequence: 10,
    tags: [tag('WTG01.ActivePower', 100), tag('WTG02.ActivePower', 200)],
};

function valueOf(state: TelemetrySync, name: string): number | null | undefined {
    if (state.phase !== 'synced') {
        throw new Error(`Expected synced, got ${state.phase}.`);
    }

    const known = state.tags.get(name);

    return known === undefined ? undefined : TagValue.lastKnown(known);
}

function synced(): TelemetrySync {
    return TelemetrySync.receiveSnapshot(TelemetrySync.start(), snapshotAt10).state;
}

describe('telemetry sync (ADR-0006)', () => {
    describe('before the snapshot', () => {
        it('buffers changes and does not ask for another snapshot', () => {
            const step = TelemetrySync.receiveChanges(TelemetrySync.start(), delta(11, 'WTG01.ActivePower', 110));

            expect(step.state).toEqual({ phase: 'buffering', buffer: [delta(11, 'WTG01.ActivePower', 110)] });
            expect(step.requestSnapshot).toBe(false);
        });
    });

    describe('when the snapshot comes', () => {
        it('applies buffered changes newer than the snapshot and drops the ones it already has', () => {
            let state: TelemetrySync = TelemetrySync.start();
            state = TelemetrySync.receiveChanges(state, delta(9, 'WTG01.ActivePower', 90)).state;
            state = TelemetrySync.receiveChanges(state, delta(10, 'WTG01.ActivePower', 100)).state;
            state = TelemetrySync.receiveChanges(state, delta(11, 'WTG02.ActivePower', 210)).state;

            const step = TelemetrySync.receiveSnapshot(state, snapshotAt10);

            expect(step.requestSnapshot).toBe(false);
            expect(valueOf(step.state, 'WTG01.ActivePower')).toBe(100);
            expect(valueOf(step.state, 'WTG02.ActivePower')).toBe(210);
            expect(step.state).toMatchObject({ sequence: 11 });
        });

        it('asks for another snapshot when the buffer does not continue it', () => {
            const state = TelemetrySync.receiveChanges(
                TelemetrySync.start(),
                delta(12, 'WTG01.ActivePower', 120),
            ).state;

            const step = TelemetrySync.receiveSnapshot(state, snapshotAt10);

            expect(step.state).toEqual(TelemetrySync.start());
            expect(step.requestSnapshot).toBe(true);
        });
    });

    describe('when synced', () => {
        it('applies the next change to its tag only', () => {
            const before = synced();

            const step = TelemetrySync.receiveChanges(before, delta(11, 'WTG02.ActivePower', 220));

            expect(valueOf(step.state, 'WTG02.ActivePower')).toBe(220);
            expect(valueOf(step.state, 'WTG01.ActivePower')).toBe(100);
            expect(valueOf(before, 'WTG02.ActivePower')).toBe(200);
        });

        it('applies all changes of one message', () => {
            const step = TelemetrySync.receiveChanges(synced(), {
                previous: 10,
                sequence: 14,
                changes: [tag('WTG01.ActivePower', 110), tag('WTG02.ActivePower', 220)],
            });

            expect(valueOf(step.state, 'WTG01.ActivePower')).toBe(110);
            expect(valueOf(step.state, 'WTG02.ActivePower')).toBe(220);
            expect(step.state).toMatchObject({ sequence: 14 });
        });

        it('applies a message that began before the snapshot was taken', () => {
            const step = TelemetrySync.receiveChanges(synced(), {
                previous: 8,
                sequence: 12,
                changes: [tag('WTG01.ActivePower', 120)],
            });

            expect(step.requestSnapshot).toBe(false);
            expect(valueOf(step.state, 'WTG01.ActivePower')).toBe(120);
            expect(step.state).toMatchObject({ sequence: 12 });
        });

        it('drops a change it already has', () => {
            const before = synced();

            const step = TelemetrySync.receiveChanges(before, delta(10, 'WTG01.ActivePower', 999));

            expect(step.state).toBe(before);
            expect(step.requestSnapshot).toBe(false);
        });

        it('LIVE-4: starts over when a change was lost', () => {
            const step = TelemetrySync.receiveChanges(synced(), delta(12, 'WTG01.ActivePower', 120));

            expect(step.state).toEqual(TelemetrySync.start());
            expect(step.requestSnapshot).toBe(true);
        });

        it('adds a tag the snapshot did not have', () => {
            const step = TelemetrySync.receiveChanges(synced(), delta(11, 'WTG03.ActivePower', 300));

            expect(valueOf(step.state, 'WTG03.ActivePower')).toBe(300);
        });

        it('ignores a late snapshot older than the state and takes a newer one', () => {
            const ahead = TelemetrySync.receiveChanges(synced(), delta(11, 'WTG01.ActivePower', 110)).state;

            expect(TelemetrySync.receiveSnapshot(ahead, snapshotAt10).state).toBe(ahead);
            expect(
                TelemetrySync.receiveSnapshot(ahead, { sequence: 20, tags: [tag('WTG01.ActivePower', 500)] }).state,
            ).toMatchObject({
                sequence: 20,
            });
        });
    });
});
