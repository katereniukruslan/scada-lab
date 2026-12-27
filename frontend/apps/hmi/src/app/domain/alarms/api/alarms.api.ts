import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { AlarmsService } from '@scadalab/api/alarms';

import type { Alarm, AlarmList, AlarmLogLine } from '../model/alarm';
import { toAlarmList, toAlarmLogLine } from './alarm.mapper';

@Injectable()
export class AlarmsApi {
    private readonly client = inject(AlarmsService);

    public getList(): Observable<AlarmList> {
        return this.client.getAlarms().pipe(map(toAlarmList));
    }

    /** Names the occurrence the operator saw: the server refuses an older one. */
    public acknowledge({ id, number }: Alarm): Observable<unknown> {
        return this.client.acknowledgeAlarm(id, { number });
    }

    /** The newest first. `before`: only lines older than the one with this id. */
    public getLog(before: number | null, limit: number): Observable<readonly AlarmLogLine[]> {
        return this.client.getAlarmLog(before ?? undefined, limit).pipe(map(({ lines }) => lines.map(toAlarmLogLine)));
    }
}
