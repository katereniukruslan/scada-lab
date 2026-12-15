import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The title of the current screen and one line about it, rendered once by the shell (ADR-0023). Our own `<h1>`: the
 * kit's content header renders an `<h2>` inside its shadow DOM, and a screen needs one top-level heading (WCAG 1.3.1,
 * 2.4.6). A part of the shell only: no screen renders it.
 */
@Component({
  selector: 'hmi-screen-title',
  template: `
    <h1>{{ heading() }}</h1>
    @let text = description();
    @if (text !== null) {
      <p>{{ text }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-block: 1rem;
    }
    h1 {
      margin: 0;
      font: var(--hmi-font-screen-title);
      color: var(--hmi-color-text);
    }
    p {
      margin: 0.25rem 0 0;
      font: var(--hmi-font-body);
      color: var(--hmi-color-text-secondary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenTitle {
  public readonly heading = input.required<string>();
  public readonly description = input.required<string | null>();
}
