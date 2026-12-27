import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { HistoryService } from '@scadalab/api/history';

import { endAtLastCollected, type TagHistory, type TagHistoryQuery } from '../model/tag-history';
import { toTagHistory } from './history.mapper';

@Injectable()
export class HistoryApi {
    private readonly client = inject(HistoryService);

    /** Until the moment of the call: to move on, call it again. */
    public get({ tag, lengthMs }: TagHistoryQuery): Observable<TagHistory> {
        const now = Date.now();

        return this.client
            .getTagHistory(tag, new Date(now - lengthMs).toISOString(), new Date(now).toISOString())
            .pipe(map((response) => endAtLastCollected(toTagHistory(response))));
    }
}
