import type { Routes } from '@angular/router';

// Features are loaded lazily; a static import of a feature fails lint (ADR-0021).
export const routes: Routes = [
  { path: 'tags', loadChildren: () => import('./feature/tags').then((m) => m.TAGS_ROUTES) },
  { path: '', pathMatch: 'full', redirectTo: 'tags' },
];
