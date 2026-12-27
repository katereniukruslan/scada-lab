import { inject, Injectable } from '@angular/core';

import { defer, map, type Observable } from 'rxjs';

import { HistoryService } from '@scadalab/api/history';

import { endAtLastCollected, type TagHistory, type TagHistoryQuery } from '../model/tag-history';
import { toTagHistory } from './history.mapper';

@Injectable()
export class HistoryApi {
    private readonly client = inject(HistoryService);

    /** "Now" is the moment of the request: a repeated one moves on. */
    public get({ tag, lengthMs }: TagHistoryQuery): Observable<TagHistory> {
        return defer(() => {
            const now = Date.now();

            return this.client.getTagHistory(tag, new Date(now - lengthMs).toISOString(), new Date(now).toISOString());
        }).pipe(map((response) => endAtLastCollected(toTagHistory(response))));
    }
}
