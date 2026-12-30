import type { TagSnapshotResponse } from '@scadalab/api/telemetry/model';

import { toTagSnapshot } from './telemetry.mapper';

describe('toTagSnapshot', () => {
    it('keeps the sequence and turns ISO timestamps into dates', () => {
        const dto: TagSnapshotResponse = {
            sequence: 42,
            tags: [
                {
                    name: 'WTG01.ActivePower',
                    value: 2150,
                    unit: 'kW',
                    source: 'WTG01',
                    quality: 'Good',
                    reason: 'None',
                    sourceTimestamp: '2026-12-14T11:53:53+00:00',
                    receivedTimestamp: '2026-12-14T11:53:54+00:00',
                },
            ],
        };

        const snapshot = toTagSnapshot(dto);

        expect(snapshot.sequence).toBe(42);
        expect(snapshot.tags[0]?.sourceTimestamp?.toISOString()).toBe('2026-12-14T11:53:53.000Z');
    });

    it('keeps a missing value null, never 0 (CLAUDE.md, rule 2)', () => {
        const dto: TagSnapshotResponse = {
            sequence: 0,
            tags: [
                {
                    name: 'WTG01.ActivePower',
                    value: null,
                    unit: 'kW',
                    source: 'WTG01',
                    quality: 'Bad',
                    reason: 'NoDataYet',
                    sourceTimestamp: null,
                    receivedTimestamp: null,
                },
            ],
        };

        const tag = toTagSnapshot(dto).tags[0];

        expect(tag).toMatchObject({ quality: 'Bad', last: null });
        expect(tag?.sourceTimestamp).toBeNull();
    });
});
