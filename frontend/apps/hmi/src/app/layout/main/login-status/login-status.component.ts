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

    // LIVE-2: a cached session cannot confirm the current identity or logout.
    protected readonly label = computed(() => {
        const session = this.store.session();

        switch (session.state) {
            case 'loading':
                return this.texts.loading;
            case 'error':
                return this.texts.unavailable;
            case 'result':
                return session.value?.name ?? this.texts.signedOut;
            case 'stale':
                return session.last === null ? this.texts.unavailable : this.texts.lastUser(session.last.name);
        }
    });

    protected readonly description = computed(() => {
        const session = this.store.session();

        return Loadable.isCurrent(session) && session.value !== null
            ? this.texts.present(session.value.name)
            : this.label();
    });

    protected async logOut(dialog: HTMLDialogElement): Promise<void> {
        if (await this.store.logOut()) {
            dialog.close();
        }
    }
}
