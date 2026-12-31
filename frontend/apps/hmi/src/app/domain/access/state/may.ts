import { inject, InjectionToken } from '@angular/core';

import { Loadable } from '../../../core/loadable';
import type { Permission } from '../model/session';
import { SessionStore } from './session.store';

/** `may('alarms.acknowledge')`: reads a signal, so a template follows a permission that is given or taken away. */
export const MAY = new InjectionToken<(permission: Permission) => boolean>('May', {
    factory: () => {
        const { session } = inject(SessionStore);

        return (permission) => Loadable.lastKnownOr(session(), null)?.permissions.includes(permission) ?? false;
    },
});
