import { TestBed } from '@angular/core/testing';

import { firstValueFrom, timeout } from 'rxjs';

import { PageMessages } from './page-messages';

function openPage(): BroadcastChannel {
    const page = new BroadcastChannel('scada-hmi');
    onTestFinished(() => {
        page.close();
    });

    return page;
}

describe('PageMessages', () => {
    it('hears another page, and only what it listens for', async () => {
        const received = firstValueFrom(TestBed.inject(PageMessages).received('session').pipe(timeout(1_000)));
        const other = openPage();

        other.postMessage('something else');
        other.postMessage('session');

        expect(await received).toMatchObject({ data: 'session' });
    });

    it('tells the others', async () => {
        const other = openPage();
        const told = new Promise((resolve) => {
            other.onmessage = ({ data }) => {
                resolve(data);
            };
        });

        TestBed.inject(PageMessages).send('session');

        expect(await told).toBe('session');
    });
});
