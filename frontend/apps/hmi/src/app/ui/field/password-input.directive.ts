import { Directive, input } from '@angular/core';
import { FormField } from '@angular/forms/signals';

import { FieldValidity } from './field-validity.directive';

@Directive({
    selector: 'input[hmiPasswordInput]',
    hostDirectives: [{ directive: FormField, inputs: ['formField'] }, FieldValidity],
    host: {
        class: 'hmi-text-edit',
        '[type]': '"password"',
        '[attr.autocomplete]': 'autocomplete()',
    },
})
export class PasswordInput {
    public readonly autocomplete = input.required<'current-password' | 'new-password'>();
}
