import { Component, computed, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { PAGE_URL } from './page-url';

@Component({ template: '{{ tag() }}' })
class Trends {
    private readonly url = inject(PAGE_URL);

    protected readonly tag = computed(() => this.url.queryParam('tag') ?? 'none');
}

@Component({ template: '' })
class Other {}

async function open(url: string) {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([
                { path: 'lab', children: [{ path: 'trends', component: Trends }] },
                { path: 'other', component: Other },
            ]),
        ],
    });
    const harness = await RouterTestingHarness.create(url);

    return {
        harness,
        pageUrl: TestBed.inject(PAGE_URL),
        router: TestBed.inject(Router),
        shown: () => harness.routeNativeElement?.textContent,
    };
}

describe('PAGE_URL', () => {
    it('follows the address, also after another screen', async () => {
        const { harness, shown } = await open('/lab/trends');
        expect(shown()).toBe('none');

        await harness.navigateByUrl('/lab/trends?tag=WTG01.ActivePower');
        expect(shown()).toBe('WTG01.ActivePower');

        await harness.navigateByUrl('/other');
        await harness.navigateByUrl('/lab/trends?tag=WTG02.ActivePower');
        expect(shown()).toBe('WTG02.ActivePower');
    });

    it('changes what it is given, keeps the screen and the rest; null removes', async () => {
        const { harness, pageUrl, router } = await open('/lab/trends?tag=WTG01.ActivePower&range=1h');

        pageUrl.changeQuery({ tag: 'WTG02.ActivePower' });
        await harness.fixture.whenStable();
        expect(router.url).toBe('/lab/trends?tag=WTG02.ActivePower&range=1h');

        pageUrl.changeQuery({ range: null });
        await harness.fixture.whenStable();
        expect(router.url).toBe('/lab/trends?tag=WTG02.ActivePower');
    });
});
