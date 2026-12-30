import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-placeholder',
    template: `{{ text() }}`,
    styleUrl: './placeholder.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Placeholder {
    public readonly text = input.required<string>();
}
