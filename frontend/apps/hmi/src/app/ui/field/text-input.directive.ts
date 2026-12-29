import { Directive } from '@angular/core';
import { FormField } from '@angular/forms/signals';

import { FieldValidity } from './field-validity.directive';

@Directive({
    selector: 'input[hmiTextInput]',
    hostDirectives: [
        FieldValidity,
        {
            directive: FormField,
            inputs: ['formField'],
        },
    ],
    host: {
        class: 'hmi-text-edit',
        type: 'text',
        autocapitalize: 'none',
        spellcheck: 'false',
    },
})
export class TextInput {}
