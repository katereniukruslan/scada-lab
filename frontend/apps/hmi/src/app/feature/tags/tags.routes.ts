import type { Routes } from '@angular/router';

import { TagsScreen } from './tags-screen/tags-screen';

/** Routes of the tags feature; the app loads them lazily (ADR-0014). */
export const TAGS_ROUTES: Routes = [{ path: '', component: TagsScreen }];
