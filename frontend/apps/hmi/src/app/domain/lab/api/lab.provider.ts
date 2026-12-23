import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { LabService } from '@scadalab/api/lab';

import { LabApi } from './lab.api';

/** For the routes of the Lab screens: nothing else in the app can inject the Lab API. */
export function provideLabApi(): EnvironmentProviders {
    return makeEnvironmentProviders([LabService, LabApi]);
}
