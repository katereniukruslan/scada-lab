import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-rows-placeholder',
    template: `
        <tr>
            <td [attr.colspan]="columns()">{{ text() }}</td>
        </tr>
    `,
    styleUrl: './rows-placeholder.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowsPlaceholder {
    public readonly text = input.required<string>();
    public readonly columns = input.required<number>();
}
