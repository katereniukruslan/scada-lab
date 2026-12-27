import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { HistoryService } from '@scadalab/api/history';

import { HistoryApi } from './history.api';

export function provideHistoryApi(): EnvironmentProviders {
    return makeEnvironmentProviders([HistoryService, HistoryApi]);
}
