import type { Routes } from '@angular/router';
import { describeScreen } from './core/screen';

// Features are loaded lazily; a static import of a feature fails lint (ADR-0021). A screen's title and description
// live here, next to its path; the shell renders them (ADR-0023).
export const routes: Routes = [
  {
    path: 'tags',
    ...describeScreen({
      title: 'Tags',
      description: 'Diagnostics: every tag with its quality and source time (UTC)',
    }),
    loadChildren: () => import('./feature/tags').then((m) => m.TAGS_ROUTES),
  },
  { path: '', pathMatch: 'full', redirectTo: 'tags' },
];
