import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { MAIN_TEXTS } from '../main.texts';

/**
 * The title band of the current screen, rendered once by the shell (ADR-0023): the path to the screen, its title and
 * one line about it. Our own `<h1>`: the kit's content header renders an `<h2>` inside its shadow DOM, and a screen
 * needs one top-level heading (WCAG 1.3.1, 2.4.6). A part of the shell only: no screen renders it.
 *
 * The path is the ISA-101 way back up (`Diagnostics › Tags`, later `Overview › WTG03 › Tags`), marked up as a
 * breadcrumb (WAI-ARIA APG, Breadcrumb pattern). Its steps are not links yet: a category is not a screen.
 */
@Component({
    selector: 'hmi-screen-title',
    templateUrl: './screen-title.template.html',
    styleUrl: './screen-title.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenTitle {
    protected readonly texts = MAIN_TEXTS;

    public readonly heading = input.required<string>();
    public readonly description = input.required<string | null>();

    public readonly path = input<readonly string[]>([]);
}
