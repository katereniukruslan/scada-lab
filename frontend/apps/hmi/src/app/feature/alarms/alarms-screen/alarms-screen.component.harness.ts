import type { RouterTestingHarness } from '@angular/router/testing';

export class AlarmsScreenHarness {
    private readonly router: RouterTestingHarness;
    private readonly element: HTMLElement;

    public constructor(router: RouterTestingHarness) {
        const element = router.routeNativeElement;

        if (element === null) throw new Error('AlarmsScreen did not render an element.');
        this.router = router;
        this.element = element;
    }

    public stable(): Promise<unknown> {
        return this.router.fixture.whenStable();
    }

    public rows(table: 'now' | 'log'): string[] {
        const host = table === 'now' ? 'hmi-alarm-table' : 'hmi-alarm-log';

        return [...this.element.querySelectorAll(`${host} tbody tr`)].map((row) =>
            [...row.children]
                .map((cell) => cell.textContent.trim())
                .filter((text) => text !== '')
                .join(' | '),
        );
    }

    public notice(): string {
        return this.element.querySelector('hmi-notice-text')?.textContent.trim() ?? '';
    }

    public button(name: string): HTMLButtonElement | null {
        const found = this.element.querySelector(`button[aria-label="${name}"]`);

        return found instanceof HTMLButtonElement ? found : null;
    }

    public isBusy(name: string): boolean {
        return this.button(name)?.getAttribute('aria-disabled') === 'true';
    }

    public links(): string[] {
        return [...this.element.querySelectorAll('hmi-alarm-log nav a')].map(
            (link) => `${link.textContent.trim()} ${link.getAttribute('href') ?? ''}`,
        );
    }
}
