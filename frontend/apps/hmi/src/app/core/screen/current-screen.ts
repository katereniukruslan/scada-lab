import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { type ActivatedRouteSnapshot, type Route, type RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const PRODUCT_NAME = 'ScadaLab HMI';

export interface ScreenInfo {
  readonly title: string;
  readonly description: string | null;
}

const DESCRIPTION = 'description';

export function describeScreen(screen: { title: string; description: string }): Pick<Route, 'title' | 'data'> {
  return { title: screen.title, data: { [DESCRIPTION]: screen.description } };
}

@Injectable({ providedIn: 'root' })
export class CurrentScreen extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly shown = signal<ScreenInfo | null>(null);

  public readonly info = this.shown.asReadonly();

  public override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot);

    if (title === undefined) {
      this.shown.set(null);
      this.title.setTitle(PRODUCT_NAME);
      return;
    }

    this.shown.set({ title, description: descriptionOf(snapshot) });
    this.title.setTitle(`${title} · ${PRODUCT_NAME}`);
  }
}

function descriptionOf(snapshot: RouterStateSnapshot): string | null {
  let route: ActivatedRouteSnapshot = snapshot.root;
  while (route.firstChild !== null) {
    route = route.firstChild;
  }

  const value: unknown = route.data[DESCRIPTION];
  return typeof value === 'string' ? value : null;
}
