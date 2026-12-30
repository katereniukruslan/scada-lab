import { DestroyRef, inject, Injectable } from '@angular/core';

import { filter, fromEvent, type Observable } from 'rxjs';

/** Everything one page of the HMI tells the others. */
export type PageTopic = 'login' | 'logout';

@Injectable({ providedIn: 'root' })
export class PageBroadcast {
    private readonly channel = new BroadcastChannel('scada-hmi');

    public constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.channel.close();
        });
    }

    public send(topic: PageTopic): void {
        this.channel.postMessage(topic);
    }

    public received(topic: PageTopic): Observable<unknown> {
        return fromEvent<MessageEvent<unknown>>(this.channel, 'message').pipe(filter(({ data }) => data === topic));
    }
}
