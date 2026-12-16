import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app.component';
import { ChannelRegistry } from './core/channels';
import { FakeChannels } from './core/channels/testing/fake-channels';

describe('App', () => {
    it('shows the product name in the header of the shell', async () => {
        TestBed.configureTestingModule({
            providers: [provideRouter([]), { provide: ChannelRegistry, useClass: FakeChannels }],
        });
        const fixture = TestBed.createComponent(App);
        await fixture.whenStable();

        // nativeElement is typed `any`: narrow it with a check, never with `as`.
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) {
            throw new Error('The root component did not render an element.');
        }
        // The iX header is a web component; Angular sets its `name` as a property (ADR-0022).
        expect(element.querySelector('ix-application-header')?.name).toBe('ScadaLab HMI');
    });

    it('opens no link to the SCADA by itself: a screen that needs live data does', async () => {
        TestBed.configureTestingModule({
            providers: [provideRouter([]), { provide: ChannelRegistry, useClass: FakeChannels }],
        });
        const fixture = TestBed.createComponent(App);
        await fixture.whenStable();

        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) {
            throw new Error('The root component did not render an element.');
        }
        expect(element.querySelector('hmi-connection-status')?.textContent.trim()).toBe('');
    });
});
