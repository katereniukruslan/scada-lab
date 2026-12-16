import { Directive } from '@angular/core';

@Directive({ selector: 'table[hmiTable]', host: { class: 'ix-table' } })
export class Table {}
