import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { LabService } from '@scadalab/api/lab';

import { LabApi } from './lab.api';

export function provideLabApi(): EnvironmentProviders {
    return makeEnvironmentProviders([LabService, LabApi]);
}
