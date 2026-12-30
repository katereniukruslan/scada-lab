import { DestroyRef, inject, Injectable } from '@angular/core';

import { filter, fromEvent, type Observable } from 'rxjs';

/** `session.login`: the domain that sends it comes first, so that two domains do not hear each other. */
export type BroadcastMessage = `${string}.${string}`;

@Injectable({ providedIn: 'root' })
export class PageBroadcast {
    private readonly channel = new BroadcastChannel('scada-hmi');

    public constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.channel.close();
        });
    }

    public send(message: BroadcastMessage): void {
        this.channel.postMessage(message);
    }

    public received(message: BroadcastMessage): Observable<unknown> {
        return fromEvent<MessageEvent<unknown>>(this.channel, 'message').pipe(filter(({ data }) => data === message));
    }
}
