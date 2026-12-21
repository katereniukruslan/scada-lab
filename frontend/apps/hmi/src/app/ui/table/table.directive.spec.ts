import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Table } from './table.directive';

@Component({
    imports: [Table],
    template: `<table hmiTable class="own">
        <tbody>
            <tr>
                <td>WTG01</td>
            </tr>
        </tbody>
    </table>`,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

describe('Table', () => {
    it('styles a native table with the kit and keeps its own classes and semantics', async () => {
        const fixture = TestBed.createComponent(Host);
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) {
            throw new Error('The host did not render an element.');
        }

        const table = element.querySelector('table');
        expect(table?.classList.contains('hmi-table')).toBe(true);
        expect(table?.classList.contains('own')).toBe(true);
        expect(table?.querySelector(':scope > tbody > tr > td')?.textContent).toBe('WTG01');
    });
});
