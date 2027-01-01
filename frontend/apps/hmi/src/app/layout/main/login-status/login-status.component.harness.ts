import type { ComponentFixture } from '@angular/core/testing';

import { elements, hostElement } from '../../../../testing';
import type { LoginStatus } from './login-status.component';

const ELEMENTS = {
    user: 'user',
    dialog: 'login-dialog',
    status: 'session-status',
    cancel: 'cancel-login',
    login: 'login',
    password: 'password',
    error: 'login-error',
    logIn: 'log-in',
    logOut: 'log-out',
} as const;

export class LoginStatusHarness {
    private readonly fixture: ComponentFixture<LoginStatus>;
    private readonly elements: ReturnType<typeof elements>;

    public constructor(fixture: ComponentFixture<LoginStatus>) {
        this.fixture = fixture;
        this.elements = elements(hostElement(fixture));
    }

    public header(): string {
        return this.elements.text(ELEMENTS.user);
    }

    public label(): string | null {
        return this.elements.get(ELEMENTS.user).getAttribute('aria-label');
    }

    public status(): string {
        return this.elements.text(ELEMENTS.status);
    }

    public async cancel(): Promise<void> {
        await this.click(ELEMENTS.cancel);
    }

    public isOpen(): boolean {
        return this.elements.get(ELEMENTS.dialog).hasAttribute('open');
    }

    public error(): string {
        return this.elements.text(ELEMENTS.error);
    }

    public errorRole(): string | null {
        return this.elements.get(ELEMENTS.error).role;
    }

    public password(): string {
        return this.elements.get(ELEMENTS.password, HTMLInputElement).value;
    }

    public offersLogout(): boolean {
        return this.elements.has(ELEMENTS.logOut);
    }

    public async open(): Promise<void> {
        await this.click(ELEMENTS.user);
    }

    public async logIn(login: string, password: string): Promise<void> {
        this.type(ELEMENTS.login, login);
        this.type(ELEMENTS.password, password);
        await this.fixture.whenStable();
        await this.click(ELEMENTS.logIn);
    }

    public async logOut(): Promise<void> {
        await this.click(ELEMENTS.logOut);
    }

    private async click(id: string): Promise<void> {
        this.elements.get(id).click();
        await this.fixture.whenStable();
    }

    private type(id: string, text: string): void {
        const field = this.elements.get(id, HTMLInputElement);
        field.value = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
    }
}
