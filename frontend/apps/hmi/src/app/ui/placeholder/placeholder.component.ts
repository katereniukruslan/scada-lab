import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** In place of what is not there. */
@Component({
    selector: 'hmi-placeholder',
    template: `{{ text() }}`,
    styleUrl: './placeholder.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Placeholder {
    public readonly text = input.required<string>();
}
