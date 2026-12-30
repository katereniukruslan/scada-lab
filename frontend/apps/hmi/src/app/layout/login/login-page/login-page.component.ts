import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { PLANT_NAME, PRODUCT_NAME } from '../../../core/navigation';
import { SessionStore } from '../../../domain/access';
import { MessageText } from '../../../ui';
import { LoginForm } from '../login-form/login-form.component';
import { LOGIN_TEXTS } from '../login.texts';

@Component({
    selector: 'hmi-login-page',
    imports: [LoginForm, MessageText],
    templateUrl: './login-page.template.html',
    styleUrl: './login-page.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
    protected readonly store = inject(SessionStore);

    protected readonly texts = LOGIN_TEXTS;
    protected readonly product = PRODUCT_NAME;
    protected readonly plant = PLANT_NAME;
}
