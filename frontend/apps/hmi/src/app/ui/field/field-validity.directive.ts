import { computed, Directive, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';

@Directive({
    host: { '[attr.aria-invalid]': 'isWrong()' },
})
export class FieldValidity {
    private readonly state = inject(FormField).state;

    protected readonly isWrong = computed(() => this.state().touched() && this.state().invalid());
}
