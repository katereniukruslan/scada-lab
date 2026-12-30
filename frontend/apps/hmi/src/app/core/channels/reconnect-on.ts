import { InjectionToken } from '@angular/core';

import { NEVER, type Observable } from 'rxjs';

export const RECONNECT_ON = new InjectionToken<Observable<unknown>>('ReconnectOn', { factory: () => NEVER });
