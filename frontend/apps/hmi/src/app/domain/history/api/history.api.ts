import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { HistoryService } from '@scadalab/api/history';

import { NOW } from '../../../core/time';
import { endAtLastCollected, type TagHistory, type TagHistoryQuery } from '../model/tag-history';
import { toTagHistory } from './history.mapper';

@Injectable()
export class HistoryApi {
    private readonly client = inject(HistoryService);
    private readonly now = inject(NOW);

    /** A period until now ends at the moment of the call: to move on, call it again. */
    public get({ tag, period }: TagHistoryQuery): Observable<TagHistory> {
        if (period.kind === 'fixed') return this.read(tag, period.from, period.to);
        const now = this.now();

        return this.read(tag, new Date(now.getTime() - period.lengthMs), now).pipe(map(endAtLastCollected));
    }

    private read(tag: string, from: Date, to: Date): Observable<TagHistory> {
        return this.client.getTagHistory(tag, from.toISOString(), to.toISOString()).pipe(map(toTagHistory));
    }
}
