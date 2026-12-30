import { TestBed } from '@angular/core/testing';

import { firstValueFrom, timeout } from 'rxjs';

import { PageBroadcast } from './page-broadcast';

const MESSAGE = 'test.message';

function openPage(): BroadcastChannel {
    const page = new BroadcastChannel('scada-hmi');
    onTestFinished(() => {
        page.close();
    });

    return page;
}

describe('PageBroadcast', () => {
    it('hears another page, and only what it listens for', async () => {
        const received = firstValueFrom(TestBed.inject(PageBroadcast).received(MESSAGE).pipe(timeout(1_000)));
        const other = openPage();

        other.postMessage('something else');
        other.postMessage(MESSAGE);

        expect(await received).toMatchObject({ data: MESSAGE });
    });

    it('tells the others', async () => {
        const other = openPage();
        const told = new Promise((resolve) => {
            other.onmessage = ({ data }) => {
                resolve(data);
            };
        });

        TestBed.inject(PageBroadcast).send(MESSAGE);

        expect(await told).toBe(MESSAGE);
    });
});
