import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The placeholder of a table: one row, as wide as the table. */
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
