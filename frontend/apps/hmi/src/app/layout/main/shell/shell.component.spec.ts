import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ChannelRegistry } from '../../../core/channels';
import { FakeChannels } from '../../../core/channels/testing/fake-channels';
import { describeScreen } from '../../../core/navigation';
import { Shell } from './shell.component';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class Blank {}

describe('Shell', () => {
    it('builds the menu from the described routes: a screen brings its own item (ADR-0023)', async () => {
        TestBed.configureTestingModule({
            providers: [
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
            ],
        });
        const fixture = TestBed.createComponent(Shell);
        await fixture.whenStable();

        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) {
            throw new Error('The shell did not render an element.');
        }
        // iX elements are web components; Angular sets `label` as a property (ADR-0022).
        const categories = [...element.querySelectorAll('ix-menu-category')].map((category) => category.label);
        const items = [...element.querySelectorAll('ix-menu-item')].map((item) => item.label);
        expect(categories).toEqual(['Operations', 'Diagnostics']);
        expect(items).toEqual(['Overview', 'Tags']);
    });
});
