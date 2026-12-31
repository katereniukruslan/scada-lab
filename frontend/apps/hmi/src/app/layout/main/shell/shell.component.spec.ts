import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, type EnvironmentProviders } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { elements, hostElement } from '../../../../testing';
import { ChannelRegistry, ConnectionStore } from '../../../core/channels';
import { FakeChannels } from '../../../core/channels/testing/fake-channels';
import { describeScreen } from '../../../core/navigation';
import { provideAppearance } from '../../../core/theme';
import { workstationTimeFormat } from '../../../core/time';
import { provideAccessApi } from '../../../domain/access';
import { AlarmsStore, provideAlarmsApi } from '../../../domain/alarms';
import { TIME_FORMAT } from '../../../ui';
import { Shell } from './shell.component';

@Component({ template: '' })
class Blank {}

const ELEMENTS = {
    category: 'menu-category',
    link: 'menu-link',
    skipLink: 'skip-link',
    content: 'content',
    themeSwitch: 'theme-switch',
} as const;

async function renderShell(uiKit: EnvironmentProviders[] = []) {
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
            { provide: ChannelRegistry, useClass: FakeChannels },
            provideHttpClient(),
            provideHttpClientTesting(),
            provideAccessApi(),
            provideAlarmsApi(),
            { provide: TIME_FORMAT, useValue: workstationTimeFormat },
            ...uiKit,
        ],
    });
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();

    const element = hostElement(fixture);

    return { fixture, element, shell: elements(element) };
}

describe('Shell', () => {
    afterEach(() => {
        localStorage.clear();
        delete document.documentElement.dataset['hmiTheme'];
        delete document.documentElement.dataset['hmiDensity'];
        delete document.documentElement.dataset['hmiFont'];
    });

    it('builds the menu from the described routes: a screen brings its own item (ADR-0023)', async () => {
        const { shell } = await renderShell();
        const texts = (id: string) => shell.all(id).map((one) => one.textContent.trim());

        expect(texts(ELEMENTS.category)).toEqual(['Operations', 'Diagnostics']);
        expect(texts(ELEMENTS.link)).toEqual(['Overview', 'Tags']);
    });

    it('starts with every category expanded; a category header collapses it (Angular Aria accordion)', async () => {
        const { fixture, shell } = await renderShell();
        const [operations] = shell.all(ELEMENTS.category);

        expect(operations?.getAttribute('aria-expanded')).toBe('true');

        operations?.click();
        await fixture.whenStable();

        expect(operations?.getAttribute('aria-expanded')).toBe('false');
    });

    it('skips the menu without leaving the screen (WCAG 2.4.1)', async () => {
        const { element, shell } = await renderShell();
        document.body.append(element);
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        shell.get(ELEMENTS.skipLink).dispatchEvent(click);

        expect(click.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(shell.get(ELEMENTS.content));
    });

    it('switches the theme with one button that offers the other one', async () => {
        const { fixture, shell } = await renderShell();

        expect(shell.text(ELEMENTS.themeSwitch)).toBe('Dark');
        shell.get(ELEMENTS.themeSwitch).click();
        await fixture.whenStable();

        expect(document.documentElement.dataset['hmiTheme']).toBe('dark');

        expect(shell.text(ELEMENTS.themeSwitch)).toBe('Light');
        shell.get(ELEMENTS.themeSwitch).click();
        await fixture.whenStable();

        expect(document.documentElement.dataset['hmiTheme']).toBe('light');
    });

    it('applies a fixed theme: ignores the stored choice and offers no switch (userCanSwitch false)', async () => {
        localStorage.setItem('hmi.theme', 'light');

        const { shell } = await renderShell([
            provideAppearance({
                density: 'comfortable',
                font: 'plex-mono',
                theme: { initial: 'dark', userCanSwitch: false },
            }),
        ]);

        expect(document.documentElement.dataset['hmiTheme']).toBe('dark');
        expect(document.documentElement.dataset['hmiDensity']).toBe('comfortable');
        expect(document.documentElement.dataset['hmiFont']).toBe('plex-mono');
        expect(shell.has(ELEMENTS.themeSwitch)).toBe(false);
    });

    it('restores the choice stored in this browser when the user may switch', async () => {
        localStorage.setItem('hmi.theme', 'dark');

        await renderShell([
            provideAppearance({ density: 'compact', font: 'plex', theme: { initial: 'light', userCanSwitch: true } }),
        ]);

        expect(document.documentElement.dataset['hmiTheme']).toBe('dark');
    });
});
