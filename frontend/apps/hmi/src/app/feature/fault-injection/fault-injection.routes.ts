import type { Routes } from '@angular/router';

import { provideLabApi } from '../../domain/lab';
import { FaultInjectionScreen } from './fault-injection-screen/fault-injection-screen.component';

export const FAULT_INJECTION_ROUTES: Routes = [
    { path: '', component: FaultInjectionScreen, providers: [provideLabApi()] },
];
