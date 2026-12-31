import { TestBed } from '@angular/core/testing';

import { firstValueFrom, timeout } from 'rxjs';

import { PageBroadcast } from './page-broadcast';

const create = () => TestBed.runInInjectionContext(() => new PageBroadcast<'started' | 'stopped'>('test'));

function openPage(name = 'test'): BroadcastChannel {
    const page = new BroadcastChannel(`scada-hmi.${name}`);
    onTestFinished(() => {
        page.close();
    });

    return page;
}

describe('PageBroadcast', () => {
    it('hears another page, and only what it listens for', async () => {
        const received = firstValueFrom(create().received('started').pipe(timeout(1_000)));
        const other = openPage();

        other.postMessage('stopped');
        other.postMessage('started');

        expect(await received).toMatchObject({ data: 'started' });
    });

    it('does not hear a channel with another name', async () => {
        const heard = vi.fn();
        const broadcast = create();
        broadcast.received('started').subscribe(heard);
        const last = firstValueFrom(broadcast.received('stopped').pipe(timeout(1_000)));

        openPage('other').postMessage('started');
        openPage().postMessage('stopped');
        await last;

        expect(heard).not.toHaveBeenCalled();
    });

    it('tells the others', async () => {
        const other = openPage();
        const told = new Promise((resolve) => {
            other.onmessage = ({ data }) => {
                resolve(data);
            };
        });

        create().send('started');

        expect(await told).toBe('started');
    });
});
