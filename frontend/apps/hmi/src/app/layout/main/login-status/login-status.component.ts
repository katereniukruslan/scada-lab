import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { lastKnownOr } from '../../../core/loadable';
import { SessionStore } from '../../../domain/access';
import { LoginForm } from '../../login';
import { MAIN_TEXTS } from '../main.texts';

/**
 * Who is logged in, on every screen (ADR-0023), and the dialog to change it. A dialog and not a screen: the next operator
 * logs in over the present one while the plant stays in view (ADR-0044).
 */
@Component({
    selector: 'hmi-login-status',
    imports: [LoginForm],
    templateUrl: './login-status.template.html',
    styleUrl: './login-status.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginStatus {
    protected readonly store = inject(SessionStore);

    protected readonly texts = MAIN_TEXTS.login;

    protected readonly name = computed(() => lastKnownOr(this.store.session(), null)?.name ?? null);

    protected readonly label = computed(() => this.name() ?? this.texts.missing[this.store.session().state]);

    protected async logOut(dialog: HTMLDialogElement): Promise<void> {
        if (await this.store.logOut()) dialog.close();
    }
}
