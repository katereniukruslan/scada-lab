import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { type ActivatedRouteSnapshot, type Route, type RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** The product's name: the last part of every browser tab title and the name in the shell header. */
export const PRODUCT_NAME = 'ScadaLab HMI';

/** What the shell shows above the current screen (glossary: Screen). */
export interface ScreenInfo {
  readonly title: string;
  readonly description: string | null;
}

const DESCRIPTION = 'description';

/**
 * The route fields that make a route a screen: its title and one line about it (ADR-0023). Spread it into the route,
 * so a screen is described in one place and the key cannot be misspelt. A lazy feature's own '' route inherits both.
 */
export function describeScreen(screen: { title: string; description: string }): Pick<Route, 'title' | 'data'> {
  return { title: screen.title, data: { [DESCRIPTION]: screen.description } };
}

/**
 * The screen the router shows now (glossary: Screen): sets the browser tab title ("Tags · ScadaLab HMI", WCAG 2.4.2) and gives the shell
 * the title and description to render once for every screen. Screens do not render their own title.
 *
 * Design: the router's extension point (TitleStrategy): the router calls it after every navigation, so the screen
 * is known in one place, and the tab title is one line of it.
 */
@Injectable({ providedIn: 'root' })
export class CurrentScreen extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly shown = signal<ScreenInfo | null>(null);

  /** `null` on a route that is not a screen (no title). */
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
  // Route data is typed `any`: narrow it with a check, never with `as`.
  const value: unknown = route.data[DESCRIPTION];
  return typeof value === 'string' ? value : null;
}
