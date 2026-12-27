import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { AlarmsService } from '@scadalab/api/alarms';

import { ALARMS_STREAM, liveAlarmsStream } from './alarms-stream';
import { AlarmsApi } from './alarms.api';

export function provideAlarmsApi(): EnvironmentProviders {
    return makeEnvironmentProviders([
        AlarmsService,
        AlarmsApi,
        { provide: ALARMS_STREAM, useFactory: liveAlarmsStream },
    ]);
}
