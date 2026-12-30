import { DestroyRef, inject, Injectable } from '@angular/core';

import { filter, fromEvent, type Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PageMessages {
    private readonly channel = new BroadcastChannel('scada-hmi');

    public constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.channel.close();
        });
    }

    public send(topic: string): void {
        this.channel.postMessage(topic);
    }

    public received(topic: string): Observable<unknown> {
        return fromEvent<MessageEvent<unknown>>(this.channel, 'message').pipe(filter(({ data }) => data === topic));
    }
}
