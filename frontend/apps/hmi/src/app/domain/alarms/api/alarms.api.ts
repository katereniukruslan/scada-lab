import { inject, Injectable } from '@angular/core';

import { map, type Observable } from 'rxjs';

import { AlarmsService } from '@scadalab/api/alarms';

import type { AlarmList, AlarmLogLine, AlarmOccurrenceId } from '../model/alarm';
import { toAlarmList, toAlarmLogLine } from './alarm.mapper';

@Injectable()
export class AlarmsApi {
    private readonly client = inject(AlarmsService);

    public getList(): Observable<AlarmList> {
        return this.client.getAlarms().pipe(map(toAlarmList));
    }

    public acknowledge({ id, number }: AlarmOccurrenceId): Observable<unknown> {
        return this.client.acknowledgeAlarm(id, { number });
    }

    public getLog(before: number | null, limit: number): Observable<readonly AlarmLogLine[]> {
        return this.client.getAlarmLog(before ?? undefined, limit).pipe(map(({ lines }) => lines.map(toAlarmLogLine)));
    }
}
