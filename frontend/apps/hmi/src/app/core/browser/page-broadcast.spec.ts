import { TestBed } from '@angular/core/testing';

import { firstValueFrom, timeout } from 'rxjs';

import { PageBroadcast } from './page-broadcast';

function openPage(): BroadcastChannel {
    const page = new BroadcastChannel('scada-hmi');
    onTestFinished(() => {
        page.close();
    });

    return page;
}

describe('PageBroadcast', () => {
    it('hears another page, and only what it listens for', async () => {
        const received = firstValueFrom(TestBed.inject(PageBroadcast).received('login').pipe(timeout(1_000)));
        const other = openPage();

        other.postMessage('something else');
        other.postMessage('login');

        expect(await received).toMatchObject({ data: 'login' });
    });

    it('tells the others', async () => {
        const other = openPage();
        const told = new Promise((resolve) => {
            other.onmessage = ({ data }) => {
                resolve(data);
            };
        });

        TestBed.inject(PageBroadcast).send('login');

        expect(await told).toBe('login');
    });
});
