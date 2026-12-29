import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, type EnvironmentProviders } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { filter, Subject } from 'rxjs';

import { PageMessages } from '../../../core/browser';
import { ChannelRegistry, ConnectionStore } from '../../../core/channels';
import { FakeChannels } from '../../../core/channels/testing/fake-channels';
import { describeScreen } from '../../../core/navigation';
import { provideAppearance } from '../../../core/theme';
import { workstationTime } from '../../../core/time';
import { provideAccessApi } from '../../../domain/access';
import { AlarmsStore, provideAlarmsApi } from '../../../domain/alarms';
import { TIME_DISPLAY } from '../../../ui';
import { Shell } from './shell.component';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class Blank {}

async function renderShell(
    uiKit: EnvironmentProviders[] = [],
): Promise<{ fixture: ComponentFixture<Shell>; element: HTMLElement; messages: Subject<string> }> {
    const messages = new Subject<string>();
    TestBed.configureTestingModule({
        providers: [
            AlarmsStore,
            ConnectionStore,
            provideRouter([
                {
                    path: 'tags',
                    ...describeScreen({ title: 'Tags', description: 'd', category: 'Diagnostics' }),
                    component: Blank,
                },
                {
                    path: 'overview',
                    ...describeScreen({ title: 'Overview', description: 'd', category: 'Operations' }),
                    component: Blank,
                },
                { path: '', pathMatch: 'full', redirectTo: 'tags' },
            ]),
            FakeChannels,
            { provide: ChannelRegistry, useExisting: FakeChannels },
            {
                provide: PageMessages,
                useValue: { received: (topic: string) => messages.pipe(filter((sent) => sent === topic)) },
            },
            provideHttpClient(),
            provideHttpClientTesting(),
            provideAccessApi(),
            provideAlarmsApi(),
            { provide: TIME_DISPLAY, useFactory: workstationTime },
            ...uiKit,
        ],
    });
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();

    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('The shell did not render an element.');
    }

    return { fixture, element, messages };
}

function button(element: HTMLElement, selector: string, text: string): HTMLButtonElement {
    const found = [...element.querySelectorAll(selector)].find((candidate) => candidate.textContent.trim() === text);

    if (!(found instanceof HTMLButtonElement)) {
        throw new Error(`No button "${text}" at ${selector}.`);
    }

    return found;
}

const texts = (elements: Iterable<Element>) => [...elements].map((element) => element.textContent.trim());

describe('Shell', () => {
    afterEach(() => {
        localStorage.clear();
        delete document.documentElement.dataset['hmiTheme'];
        delete document.documentElement.dataset['hmiDensity'];
        delete document.documentElement.dataset['hmiFont'];
    });

    it('builds the menu from the described routes: a screen brings its own item (ADR-0023)', async () => {
        const { element } = await renderShell();

        expect(texts(element.querySelectorAll('nav h2 button'))).toEqual(['Operations', 'Diagnostics']);
        expect(texts(element.querySelectorAll('nav a'))).toEqual(['Overview', 'Tags']);
    });

    it('starts with every category expanded; a category header collapses it (Angular Aria accordion)', async () => {
        const { fixture, element } = await renderShell();
        const operations = button(element, 'nav h2 button', 'Operations');

        expect(operations.getAttribute('aria-expanded')).toBe('true');

        operations.click();
        await fixture.whenStable();

        expect(operations.getAttribute('aria-expanded')).toBe('false');
    });

    it('opens the connections anew for the next operator', async () => {
        const { messages } = await renderShell();

        messages.next('login');

        expect(TestBed.inject(FakeChannels).reconnected).toEqual(['/hubs/alarms']);
    });

    it('skips the menu without leaving the screen (WCAG 2.4.1)', async () => {
        const { element } = await renderShell();
        document.body.append(element); // only an element in the document takes the focus
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        element.querySelector('.skip-link')?.dispatchEvent(click);

        expect(click.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(element.querySelector('main'));
    });

    it('switches the theme with one button that offers the other one', async () => {
        const { fixture, element } = await renderShell();

        button(element, 'button.theme', 'Dark').click();
        await fixture.whenStable();

        expect(document.documentElement.dataset['hmiTheme']).toBe('dark');

        button(element, 'button.theme', 'Light').click();
        await fixture.whenStable();

        expect(document.documentElement.dataset['hmiTheme']).toBe('light');
    });

    it('applies a fixed theme: ignores the stored choice and offers no switch (userCanSwitch false)', async () => {
        localStorage.setItem('hmi.theme', 'light');

        const { element } = await renderShell([
            provideAppearance({
                density: 'comfortable',
                font: 'plex-mono',
                theme: { initial: 'dark', userCanSwitch: false },
            }),
        ]);

        expect(document.documentElement.dataset['hmiTheme']).toBe('dark');
        expect(document.documentElement.dataset['hmiDensity']).toBe('comfortable');
        expect(document.documentElement.dataset['hmiFont']).toBe('plex-mono');
        expect(element.querySelector('button.theme')).toBeNull();
    });

    it('restores the choice stored in this browser when the user may switch', async () => {
        localStorage.setItem('hmi.theme', 'dark');

        await renderShell([
            provideAppearance({ density: 'compact', font: 'plex', theme: { initial: 'light', userCanSwitch: true } }),
        ]);

        expect(document.documentElement.dataset['hmiTheme']).toBe('dark');
    });
});
