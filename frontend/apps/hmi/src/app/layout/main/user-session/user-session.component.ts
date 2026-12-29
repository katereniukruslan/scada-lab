import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { SessionStore } from '../../../domain/access';
import { LoginForm } from '../../login';
import { MAIN_TEXTS } from '../main.texts';

/**
 * Who is logged in, on every screen (ADR-0023), and the dialog to change it. A dialog and not a screen: the next operator
 * logs in over the present one while the plant stays in view (ADR-0044).
 */
@Component({
    selector: 'hmi-user-session',
    imports: [LoginForm],
    templateUrl: './user-session.template.html',
    styleUrl: './user-session.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserSession {
    protected readonly store = inject(SessionStore);

    protected readonly texts = MAIN_TEXTS.user;

    /** `null`: nobody, or not known. */
    protected readonly name = computed(() => {
        const data = this.store.session();

        switch (data.state) {
            case 'loading':
            case 'error':
                return null;
            case 'result':
            case 'stale':
                return data.value?.name ?? null;
        }
    });

    protected readonly label = computed(() => {
        const data = this.store.session();

        switch (data.state) {
            case 'loading':
            case 'error':
                return MAIN_TEXTS.user.missing[data.state];
            case 'result':
            case 'stale':
                return data.value?.name ?? MAIN_TEXTS.user.nobody;
        }
    });

    protected async logOut(dialog: HTMLDialogElement): Promise<void> {
        if (await this.store.logOut()) dialog.close();
    }
}
