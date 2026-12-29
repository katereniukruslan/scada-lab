import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const TEXTS = { loading: '…', error: 'No data' };

export type MissingState = keyof typeof TEXTS;

@Component({
    selector: 'hmi-load-placeholder',
    template: `{{ texts[state()] }}`,
    styleUrl: './load-placeholder.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadPlaceholder {
    public readonly state = input.required<MissingState>();

    protected readonly texts = TEXTS;
}
