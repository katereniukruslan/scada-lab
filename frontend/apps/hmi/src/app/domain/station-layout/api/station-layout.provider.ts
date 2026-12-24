import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { StationLayoutService } from '@scadalab/api/station-layout';

import { StationLayoutApi } from './station-layout.api';

export function provideStationLayoutApi(): EnvironmentProviders {
    return makeEnvironmentProviders([StationLayoutService, StationLayoutApi]);
}
