import { expectTypeOf } from 'vitest';

import type { TagHistoryResponse } from '@scadalab/api/history/model';

import type { HistorySpan } from '../model/tag-history';
import { toTagHistory } from './history.mapper';

const from = '2026-12-27T12:00:00Z';
const to = '2026-12-27T12:01:00Z';

function history(min: number | null, max: number | null, mean: number | null): TagHistoryResponse {
    return {
        tag: 'WTG01.ActivePower',
        from,
        to,
        spans: [{ from, to, min, max, mean, quality: 'Bad', reason: 'CommFailure' }],
    };
}

describe('toTagHistory', () => {
    it('keeps Bad quality both with a retained zero and without a reading', () => {
        expect(toTagHistory(history(0, 0, 0)).spans[0]).toMatchObject({ quality: 'Bad', min: 0, max: 0, mean: 0 });
        expect(toTagHistory(history(null, null, null)).spans[0]).toMatchObject({
            quality: 'Bad',
            min: null,
            max: null,
            mean: null,
        });
        expectTypeOf<Extract<HistorySpan, { min: null }>['mean']>().toEqualTypeOf<null>();
    });

    it.each([
        [null, 2, 1],
        [0, null, 1],
        [0, 2, null],
        [0, null, null],
        [null, 2, null],
        [null, null, 1],
        [0, Infinity, 1],
    ])('rejects incomplete or non-finite statistics (%s, %s, %s)', (min, max, mean) => {
        expect(() => toTagHistory(history(min, max, mean))).toThrow('History requires');
    });
});
