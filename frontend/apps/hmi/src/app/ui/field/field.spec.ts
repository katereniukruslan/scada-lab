import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, required } from '@angular/forms/signals';

import { PasswordInput } from './password-input.directive';
import { TextInput } from './text-input.directive';

function userForm() {
    return form(signal({ text: '' }), (path) => {
        required(path.text);
    });
}

@Component({
    imports: [TextInput],
    template: '<input hmiTextInput [formField]="user.text" />',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class WithText {
    public readonly user = userForm();
}

@Component({
    imports: [PasswordInput],
    template: '<input hmiPasswordInput type="text" autocomplete="new-password" [formField]="user.text" />',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class WithPassword {
    public readonly user = userForm();
}

async function render(host: typeof WithText | typeof WithPassword) {
    const fixture = TestBed.createComponent<WithText | WithPassword>(host);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;
    const input = element instanceof HTMLElement ? element.querySelector('input') : null;

    if (input === null) throw new Error('No input.');

    return { fixture, input, user: fixture.componentInstance.user };
}

describe.each([
    ['TextInput', WithText],
    ['PasswordInput', WithPassword],
] as const)('%s', (_, host) => {
    it('is marked as wrong only after the user has been in it, until it is right', async () => {
        const { fixture, input, user } = await render(host);
        expect(input.required).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('false');

        input.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');

        input.value = 'typed';
        input.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('false');
        expect(user.text().value()).toBe('typed');
    });
});

describe('PasswordInput', () => {
    it('stays unreadable whatever the template says', async () => {
        const { input } = await render(WithPassword);

        expect(input.type).toBe('password');
        expect(input.autocomplete).toBe('new-password');
    });
});
