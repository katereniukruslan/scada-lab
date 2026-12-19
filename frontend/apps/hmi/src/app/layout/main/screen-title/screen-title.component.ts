import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { MAIN_TEXTS } from '../main.texts';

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
