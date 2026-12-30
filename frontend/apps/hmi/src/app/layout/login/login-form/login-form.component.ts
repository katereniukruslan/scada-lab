import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { form, FormRoot, validateStandardSchema } from '@angular/forms/signals';

import { SessionStore, type Credentials } from '../../../domain/access';
import { MessageText, PasswordInput, TextInput } from '../../../ui';
import { LOGIN_TEXTS } from '../login.texts';
import { loginFormSchema } from './login-form.schema';

const NO_CREDENTIALS: Credentials = { login: '', password: '' };

@Component({
    selector: 'hmi-login-form',
    imports: [FormRoot, MessageText, PasswordInput, TextInput],
    templateUrl: './login-form.template.html',
    styleUrl: './login-form.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginForm {
    protected readonly store = inject(SessionStore);

    public readonly loggedIn = output();

    protected readonly texts = LOGIN_TEXTS;

    protected readonly credentials = form(
        signal(NO_CREDENTIALS),
        (path) => {
            validateStandardSchema(path, loginFormSchema);
        },
        {
            submission: {
                action: () => this.logIn(),
                onInvalid: (all) => {
                    (all.login().invalid() ? all.login() : all.password()).focusBoundControl();
                },
            },
        },
    );

    protected readonly error = computed(() => {
        const { login, password } = this.credentials;

        const wrong = [login(), password()].find((field) => field.touched() && field.invalid());

        return this.store.changeError() ?? wrong?.errors()[0]?.message ?? null;
    });

    public clear(): void {
        this.credentials().reset(NO_CREDENTIALS);
        this.store.forgetError();
    }

    private async logIn(): Promise<void> {
        const typed = this.credentials().value();
        const isDone = await this.store.logIn(typed);

        this.credentials().reset({ ...typed, password: '' });

        if (isDone) {
            this.loggedIn.emit();
        } else this.credentials.password().focusBoundControl();
    }
}
