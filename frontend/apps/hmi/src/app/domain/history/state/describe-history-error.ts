import { HttpErrorResponse } from '@angular/common/http';

import { describeDataError } from '../../../core/errors';

const HISTORY_ERROR_TEXTS = {
    unknownTag: 'The SCADA has no such tag, and no history of it.',
    unreadable: 'The SCADA server cannot read its history now. Live values are not affected.',
};

/** This endpoint gives two statuses a meaning of their own (docs/api/history-changelog.md). */
export function describeHistoryError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
        if (error.status === 404) return HISTORY_ERROR_TEXTS.unknownTag;
        if (error.status === 503) return HISTORY_ERROR_TEXTS.unreadable;
    }

    return describeDataError(error, 'history');
}
