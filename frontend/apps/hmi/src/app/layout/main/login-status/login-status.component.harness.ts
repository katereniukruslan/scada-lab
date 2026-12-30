import type { ComponentFixture } from '@angular/core/testing';

import type { LoginStatus } from './login-status.component';

/** The user in the header in the words of its reader. */
export class LoginStatusHarness {
    private readonly fixture: ComponentFixture<LoginStatus>;
    private readonly element: HTMLElement;

    public constructor(fixture: ComponentFixture<LoginStatus>) {
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('LoginStatus did not render an element.');
        this.fixture = fixture;
        this.element = element;
    }

    public header(): string {
        return this.element.querySelector('.user')?.textContent.trim() ?? '';
    }

    public isOpen(): boolean {
        return this.dialog().hasAttribute('open');
    }

    public error(): string {
        return this.element.querySelector('[role="alert"]')?.textContent.trim() ?? '';
    }

    public password(): string {
        return this.field('current-password').value;
    }

    public button(text: string): HTMLButtonElement | null {
        const found = [...this.dialog().querySelectorAll('button')].find((one) => one.textContent.trim() === text);

        return found ?? null;
    }

    public async open(): Promise<void> {
        this.element.querySelector<HTMLButtonElement>('.user')?.click();
        await this.fixture.whenStable();
    }

    public async click(text: string): Promise<void> {
        this.button(text)?.click();
        await this.fixture.whenStable();
    }

    public async logIn(login: string, password: string): Promise<void> {
        this.type('username', login);
        this.type('current-password', password);
        await this.fixture.whenStable(); // as in a browser: what is typed is drawn before it is sent
        await this.click('Log in');
    }

    private dialog(): HTMLDialogElement {
        const dialog = this.element.querySelector('dialog');

        if (dialog === null) throw new Error('LoginStatus has no dialog.');

        return dialog;
    }

    private type(name: string, text: string): void {
        const field = this.field(name);
        field.value = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
    }

    /** By what the browser fills in there. */
    private field(name: string): HTMLInputElement {
        const field = this.element.querySelector(`input[autocomplete="${name}"]`);

        if (!(field instanceof HTMLInputElement)) throw new Error(`No field ${name}.`);

        return field;
    }
}
