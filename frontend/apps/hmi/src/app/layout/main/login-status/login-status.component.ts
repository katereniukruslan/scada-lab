import { Component, computed, inject } from '@angular/core';

import { Loadable } from '../../../core/loadable';
import { SessionStore } from '../../../domain/access';
import { Busy } from '../../../ui';
import { LoginForm } from '../../login';
import { MAIN_TEXTS } from '../main.texts';

@Component({
    selector: 'hmi-login-status',
    imports: [Busy, LoginForm],
    templateUrl: './login-status.template.html',
    styleUrl: './login-status.style.css',
})
export class LoginStatus {
    protected readonly store = inject(SessionStore);

    protected readonly texts = MAIN_TEXTS.login;

    protected readonly name = computed(() => Loadable.lastKnownOr(this.store.session(), null)?.name ?? null);

    protected readonly label = computed(() => this.name() ?? this.texts.missing[this.store.session().state]);

    protected async logOut(dialog: HTMLDialogElement): Promise<void> {
        if (await this.store.logOut()) {
            dialog.close();
        }
    }
}
