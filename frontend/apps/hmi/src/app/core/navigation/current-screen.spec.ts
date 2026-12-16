import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { CurrentScreen } from './current-screen';
import { describeScreen } from './describe-screen';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class Blank {}

async function navigate(url: string): Promise<CurrentScreen> {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([
                // Like a lazy feature: the screen is described on the parent, the feature's own '' route renders it.
                {
                    path: 'tags',
                    ...describeScreen({ title: 'Tags', description: 'Every tag', category: 'Diagnostics' }),
                    children: [{ path: '', component: Blank }],
                },
                { path: 'bare', component: Blank },
            ]),
            { provide: TitleStrategy, useExisting: CurrentScreen },
        ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);

    return TestBed.inject(CurrentScreen);
}

describe('CurrentScreen', () => {
    it('names the browser tab after the screen and the product', async () => {
        await navigate('/tags');

        expect(TestBed.inject(Title).getTitle()).toBe('Tags · ScadaLab HMI');
    });

    it('gives the shell the title and description of a lazy feature screen', async () => {
        const screen = await navigate('/tags');

        expect(screen.info()).toEqual({ title: 'Tags', description: 'Every tag', category: 'Diagnostics' });
    });

    it('claims no screen for a route without a title', async () => {
        const screen = await navigate('/bare');

        expect(screen.info()).toBeNull();
        expect(TestBed.inject(Title).getTitle()).toBe('ScadaLab HMI');
    });
});
