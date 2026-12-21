import { Directive } from '@angular/core';

@Directive({ selector: 'table[hmiTable]', host: { class: 'hmi-table' } })
export class Table {}
