import type { Routes } from '@angular/router';

import { provideHistoryApi } from '../../domain/history';
import { TrendsScreen } from './trends-screen/trends-screen.component';

export const TRENDS_ROUTES: Routes = [{ path: '', component: TrendsScreen, providers: [provideHistoryApi()] }];
