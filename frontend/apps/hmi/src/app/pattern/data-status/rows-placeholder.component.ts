import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { LoadPlaceholder, type MissingState } from './load-placeholder.component';

/** In place of the rows of a table: one row, as wide as the table. */
@Component({
    selector: 'hmi-rows-placeholder',
    imports: [LoadPlaceholder],
    template: `
        <tr>
            <td [attr.colspan]="columns()">
                @let missing = state();
                @if (missing === 'empty') {
                    {{ message() }}
                } @else {
                    <hmi-load-placeholder [state]="missing" />
                }
            </td>
        </tr>
    `,
    styleUrl: './rows-placeholder.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowsPlaceholder {
    public readonly state = input.required<MissingState | 'empty'>();
    public readonly message = input.required<string>();
    public readonly columns = input.required<number>();
}
