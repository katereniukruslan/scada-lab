import { InjectionToken } from '@angular/core';

import { PageBroadcast } from '../../../core/browser';

export type SessionMessage = 'login' | 'logout';

export const SESSION_BROADCAST = new InjectionToken('SessionBroadcast', {
    factory: () => new PageBroadcast<SessionMessage>('session'),
});
