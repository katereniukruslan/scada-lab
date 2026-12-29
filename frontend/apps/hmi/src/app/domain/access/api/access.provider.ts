import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { AccessService } from '@scadalab/api/access';

import { AccessApi } from './access.api';

export function provideAccessApi(): EnvironmentProviders {
    return makeEnvironmentProviders([AccessService, AccessApi]);
}
