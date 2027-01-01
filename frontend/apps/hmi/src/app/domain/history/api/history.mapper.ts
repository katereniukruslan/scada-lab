import type { TagHistoryResponse } from '@scadalab/api/history/model';

import type { HistorySpan, TagHistory } from '../model/tag-history';

function toSpan({ from, to, quality, min, max, mean }: TagHistoryResponse['spans'][number]): HistorySpan {
    const interval = { from: new Date(from), to: new Date(to), quality };

    if (min === null && max === null && mean === null) return { ...interval, min, max, mean };
    if (min !== null && max !== null && mean !== null && [min, max, mean].every(Number.isFinite)) {
        return { ...interval, min, max, mean };
    }

    throw new Error('History requires three finite statistics or three nulls.');
}

export function toTagHistory({ from, to, spans }: TagHistoryResponse): TagHistory {
    return {
        from: new Date(from),
        to: new Date(to),
        spans: spans.map(toSpan),
    };
}
