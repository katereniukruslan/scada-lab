import type { TagHistoryResponse } from '@scadalab/api/history/model';

import type { TagHistory } from '../model/tag-history';

export function toTagHistory({ from, to, spans }: TagHistoryResponse): TagHistory {
    return {
        from: new Date(from),
        to: new Date(to),
        spans: spans.map((span) => ({
            from: new Date(span.from),
            to: new Date(span.to),
            min: span.min,
            max: span.max,
            mean: span.mean,
            quality: span.quality,
        })),
    };
}
