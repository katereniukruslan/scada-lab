import type { RouterTestingHarness } from '@angular/router/testing';

import { elements } from '../../../../testing';

const ELEMENTS = {
    notice: 'screen-notice',
    now: 'alarm-table',
    log: 'alarm-log',
    acknowledge: 'acknowledge',
    logPage: 'log-page',
} as const;

export class AlarmsScreenHarness {
    private readonly router: RouterTestingHarness;
    private readonly screen: ReturnType<typeof elements>;

    public constructor(router: RouterTestingHarness) {
        const element = router.routeNativeElement;

        if (element === null) throw new Error('AlarmsScreen did not render an element.');
        this.router = router;
        this.screen = elements(element);
    }

    public stable(): Promise<unknown> {
        return this.router.fixture.whenStable();
    }

    public rows(table: 'now' | 'log'): string[] {
        const { tBodies } = this.screen.get(ELEMENTS[table], HTMLTableElement);

        return [...tBodies]
            .flatMap((body) => [...body.rows])
            .map((row) =>
                [...row.cells]
                    .map((cell) => cell.textContent.trim())
                    .filter((text) => text !== '')
                    .join(' | '),
            );
    }

    public notice(): string {
        return this.screen.text(ELEMENTS.notice);
    }

    /** By its name too: every row has such a button, and a screen reader tells them apart by it. */
    public button(name: string): HTMLElement | null {
        const found = this.screen.all(ELEMENTS.acknowledge).find((one) => one.getAttribute('aria-label') === name);

        return found ?? null;
    }

    public isBusy(name: string): boolean {
        return this.button(name)?.getAttribute('aria-disabled') === 'true';
    }

    public links(): string[] {
        return this.screen
            .all(ELEMENTS.logPage)
            .map((link) => `${link.textContent.trim()} ${link.getAttribute('href') ?? ''}`);
    }
}
