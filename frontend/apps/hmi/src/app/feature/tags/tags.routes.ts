import type { Routes } from '@angular/router';
import { TagsPage } from './tags-page';

/** Routes of the tags feature; the app loads them lazily (ADR-0014). */
export const TAGS_ROUTES: Routes = [{ path: '', component: TagsPage }];
