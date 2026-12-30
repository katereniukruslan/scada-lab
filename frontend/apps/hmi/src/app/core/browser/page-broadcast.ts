import { DestroyRef, inject } from '@angular/core';

import { filter, fromEvent, type Observable } from 'rxjs';

/** What the open pages of the HMI tell each other about one domain. The domain makes its own, as a token. */
export class PageBroadcast<TMessage extends string> {
    private readonly channel: BroadcastChannel;

    public constructor(domain: string) {
        this.channel = new BroadcastChannel(`scada-hmi.${domain}`);
        inject(DestroyRef).onDestroy(() => {
            this.channel.close();
        });
    }

    public send(message: TMessage): void {
        this.channel.postMessage(message);
    }

    public received(message: TMessage): Observable<unknown> {
        return fromEvent<MessageEvent<unknown>>(this.channel, 'message').pipe(filter(({ data }) => data === message));
    }
}
