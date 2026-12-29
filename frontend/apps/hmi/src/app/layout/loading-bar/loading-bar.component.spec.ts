import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { ConnectionStore, type ChannelState } from '../../core/channels';
import { WaitingPlaces } from '../../core/loadable';
import { LoadingBar } from './loading-bar.component';

function render() {
    const navigation = signal<object | null>(null);
    const link = signal<ChannelState | null>('connected');
    TestBed.configureTestingModule({
        providers: [
            { provide: Router, useValue: { currentNavigation: navigation } },
            { provide: ConnectionStore, useValue: { state: link } },
        ],
    });
    const fixture = TestBed.createComponent(LoadingBar);
    const element: unknown = fixture.nativeElement;
    const isActive = async () => {
        await fixture.whenStable();

        return element instanceof HTMLElement && element.classList.contains('active');
    };

    return { navigation, link, isActive, waiting: TestBed.inject(WaitingPlaces) };
}

describe('LoadingBar', () => {
    it('runs while a screen is being opened', async () => {
        const { navigation, isActive } = render();
        expect(await isActive()).toBe(false);

        navigation.set({});
        expect(await isActive()).toBe(true);

        navigation.set(null);
        expect(await isActive()).toBe(false);
    });

    it('runs until the last place has its first data', async () => {
        const { waiting, isActive } = render();
        const [first, second] = [waiting.begin(), waiting.begin()];

        first();
        expect(await isActive()).toBe(true);

        second();
        expect(await isActive()).toBe(false);
    });

    it('promises no data while the link is gone', async () => {
        const { waiting, link, isActive } = render();
        waiting.begin();

        link.set('disconnected');
        expect(await isActive()).toBe(false);

        link.set('connecting');
        expect(await isActive()).toBe(true);
    });
});
