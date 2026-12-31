import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { hostElement } from '../../../testing';
import { LoadingBlocks } from '../../core/loadable';
import { LoadingBar } from './loading-bar.component';

function render() {
    const navigation = signal<object | null>(null);
    TestBed.configureTestingModule({
        providers: [{ provide: Router, useValue: { currentNavigation: navigation } }],
    });
    const fixture = TestBed.createComponent(LoadingBar);
    const element = hostElement(fixture);
    const isActive = async () => {
        await fixture.whenStable();

        return element.classList.contains('active');
    };

    return { navigation, isActive, loadingBlocks: TestBed.inject(LoadingBlocks) };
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

    it('runs until the last block has its first data', async () => {
        const { loadingBlocks, isActive } = render();
        const [first, second] = [loadingBlocks.add(), loadingBlocks.add()];

        first();
        expect(await isActive()).toBe(true);

        second();
        expect(await isActive()).toBe(false);
    });
});
